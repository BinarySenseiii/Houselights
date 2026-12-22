'use client'

import { useState, type KeyboardEvent } from 'react'
import {
	BASE,
	BASE_ORIGIN,
	FINISH,
	HOME_LANE,
	LUDO_COLORS,
	SAFE_CELLS,
	START_OFFSET,
	TRACK,
	cellOf,
	destination,
	distanceHome,
	type LudoColor,
} from '@/features/ludo/board'
import { type LudoMatch } from '@/features/ludo/engine'
import { type MoveAnimation } from '@/features/ludo/use-move-animation'
import { cn } from '@/lib/utils'
import { Glyph, SWATCH } from './palette'

const U = 10
const SURFACE = '#fbf7f0'
const LINE = '#d8cdbd'
const center = (row: number, col: number) => [(col + 0.5) * U, (row + 0.5) * U] as const

const STAR = (() => {
	const points: string[] = []
	for (let i = 0; i < 10; i++) {
		const r = i % 2 === 0 ? 3.4 : 1.5
		const a = (Math.PI / 5) * i - Math.PI / 2
		points.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`)
	}
	return points.join(' ')
})()

const startColor = Object.fromEntries(LUDO_COLORS.map(c => [START_OFFSET[c], c])) as Record<number, LudoColor>

function StaticBoard() {
	return (
		<g>
			<rect x={0} y={0} width={150} height={150} rx={7} fill={SURFACE} />
			{LUDO_COLORS.map(color => {
				const [r, c] = BASE_ORIGIN[color]
				const s = SWATCH[color]
				return (
					<g key={color}>
						<rect x={c * U + 1} y={r * U + 1} width={58} height={58} rx={6} fill={s.fill} />
						<rect x={c * U + 9} y={r * U + 9} width={42} height={42} rx={7} fill={SURFACE} />
						{[
							[1.75, 1.75],
							[1.75, 3.25],
							[3.25, 1.75],
							[3.25, 3.25],
						].map(([dr, dc]) => {
							const [x, y] = center(r + dr, c + dc)
							return <circle key={`${dr}${dc}`} cx={x} cy={y} r={5.4} fill={s.light} stroke={s.fill} strokeWidth={1} />
						})}
					</g>
				)
			})}
			{TRACK.map(([r, c], i) => {
				const start = startColor[i]
				return (
					<g key={i}>
						<rect
							x={c * U}
							y={r * U}
							width={U}
							height={U}
							fill={start ? SWATCH[start].fill : '#ffffff'}
							stroke={LINE}
							strokeWidth={0.5}
						/>
						{SAFE_CELLS.has(i) && (
							<polygon
								points={STAR}
								transform={`translate(${(c + 0.5) * U} ${(r + 0.5) * U})`}
								fill={start ? 'rgba(255,255,255,0.85)' : '#c9bca8'}
							/>
						)}
					</g>
				)
			})}
			{LUDO_COLORS.map(color =>
				HOME_LANE[color].map(([r, c]) => (
					<rect
						key={`${color}${r}${c}`}
						x={c * U}
						y={r * U}
						width={U}
						height={U}
						fill={SWATCH[color].fill}
						stroke={LINE}
						strokeWidth={0.5}
					/>
				)),
			)}
			<polygon points="60,60 75,75 60,90" fill={SWATCH.red.fill} />
			<polygon points="60,60 90,60 75,75" fill={SWATCH.green.fill} />
			<polygon points="90,60 90,90 75,75" fill={SWATCH.yellow.fill} />
			<polygon points="60,90 90,90 75,75" fill={SWATCH.blue.fill} />
			<circle cx={75} cy={75} r={5.5} fill={SURFACE} opacity={0.9} />
			<circle cx={75} cy={75} r={2.4} fill="#f2b544" />
			<rect
				x={0.25}
				y={0.25}
				width={149.5}
				height={149.5}
				rx={7}
				fill="none"
				stroke="rgba(0,0,0,0.18)"
				strokeWidth={0.5}
			/>
		</g>
	)
}

interface Token {
	uid: string
	piece: number
	color: LudoColor
	progress: number
	x: number
	y: number
	scale: number
	movable: boolean
	moving: boolean
	flying: boolean
}

const STACK: Record<number, readonly (readonly [number, number])[]> = {
	1: [[0, 0]],
	2: [
		[-2.3, 0],
		[2.3, 0],
	],
	3: [
		[-2.3, -2],
		[2.3, -2],
		[0, 2.2],
	],
	4: [
		[-2.3, -2.2],
		[2.3, -2.2],
		[-2.3, 2.2],
		[2.3, 2.2],
	],
}

export interface BoardProps {
	match: LudoMatch | null
	me: string | null
	movable: number[]
	dice: number | null
	active: MoveAnimation | null
	shown: (uid: string, piece: number) => number
	names: (uid: string) => string
	onMove: (piece: number) => void
	current: string | null
}

export function LudoBoard({ match, me, movable, dice, active, shown, names, onMove, current }: BoardProps) {
	const [focus, setFocus] = useState<number | null>(null)

	const tokens: Token[] = []
	if (match)
		for (const uid of match.order) {
			const color = match.colors[uid]
			if (!color) continue
			;(match.pieces[uid] ?? []).forEach((_, piece) => {
				const progress = shown(uid, piece)
				const [r, c] = cellOf(color, progress, piece)
				const [x, y] = center(r, c)
				const isActive = active?.uid === uid && active.piece === piece
				tokens.push({
					uid,
					piece,
					color,
					progress,
					x,
					y,
					scale: 1,
					movable: uid === me && movable.includes(piece),
					moving: isActive,
					flying: !!active?.sentHome && !isActive,
				})
			})
		}

	const groups = new Map<string, Token[]>()
	for (const t of tokens) {
		if (t.progress === BASE) continue
		const key = `${t.x.toFixed(1)}:${t.y.toFixed(1)}`
		groups.set(key, [...(groups.get(key) ?? []), t])
	}
	for (const group of groups.values()) {
		if (group.length < 2) continue
		const offsets = STACK[Math.min(group.length, 4)]
		group.forEach((t, i) => {
			const [dx, dy] = offsets[i % offsets.length]
			t.x += dx
			t.y += dy
			t.scale = group.length === 2 ? 0.72 : 0.6
		})
	}

	const destinations =
		match && me && dice !== null
			? movable.flatMap(piece => {
					const to = destination(match.pieces[me][piece], dice)
					if (to === null) return []
					const [r, c] = cellOf(match.colors[me], to, piece)
					const [x, y] = center(r, c)
					return [{ piece, x, y }]
				})
			: []

	const ordered = [...tokens].sort(
		(a, b) => Number(a.movable) - Number(b.movable) || Number(a.moving) - Number(b.moving),
	)

	const press = (e: KeyboardEvent, piece: number) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault()
			onMove(piece)
		}
	}

	return (
		<svg
			viewBox="-2 -2 154 154"
			className="block h-auto w-full touch-manipulation drop-shadow-[0_18px_40px_rgba(0,0,0,0.45)] select-none"
			role="group"
			aria-label="Ludo board"
		>
			<StaticBoard />
			{destinations.map(d => (
				<circle
					key={`dest-${d.piece}`}
					cx={d.x}
					cy={d.y}
					r={focus === d.piece ? 4.6 : 3.6}
					fill="none"
					stroke={SWATCH[match!.colors[me!]].dark}
					strokeWidth={focus === d.piece ? 1.1 : 0.7}
					strokeDasharray="1.6 1.2"
					className="transition-all"
				/>
			))}
			{ordered.map(t => {
				const s = SWATCH[t.color]
				const label = `${t.uid === me ? 'Your' : `${names(t.uid)}’s`} ${s.label.toLowerCase()} piece ${t.piece + 1}, ${
					t.progress === BASE
						? 'in base'
						: t.progress === FINISH
							? 'home'
							: `${distanceHome(t.progress)} squares from home`
				}`
				const highlight = t.uid === current && t.progress !== FINISH
				return (
					<g
						key={`${t.uid}:${t.piece}`}
						style={{
							transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})`,
							transition: `transform ${t.moving ? 150 : t.flying ? 520 : 260}ms ${t.flying ? 'cubic-bezier(.5,-0.3,.4,1.3)' : 'ease-out'}`,
						}}
						className="motion-reduce:!transition-none"
						{...(t.movable
							? {
									role: 'button',
									tabIndex: 0,
									'aria-label': `Move ${label}`,
									onClick: () => onMove(t.piece),
									onKeyDown: (e: KeyboardEvent) => press(e, t.piece),
									onFocus: () => setFocus(t.piece),
									onBlur: () => setFocus(null),
									onPointerEnter: () => setFocus(t.piece),
									onPointerLeave: () => setFocus(null),
									cursor: 'pointer',
								}
							: { role: 'img', 'aria-label': label })}
					>
						{t.movable && (
							<>
								<circle r={7} fill="transparent" />
								<circle r={5.2} fill="none" stroke={s.fill} strokeWidth={1}>
									<animate attributeName="r" values="4.4;6.2;4.4" dur="1.1s" repeatCount="indefinite" />
									<animate attributeName="opacity" values="1;0.2;1" dur="1.1s" repeatCount="indefinite" />
								</circle>
							</>
						)}
						<ellipse cx={0} cy={3.1} rx={3.4} ry={1.4} fill="rgba(0,0,0,0.28)" />
						<circle
							r={3.7}
							fill={s.fill}
							stroke={highlight || t.movable ? '#ffffff' : s.dark}
							strokeWidth={t.movable ? 1 : 0.7}
						/>
						<circle cx={-0.9} cy={-1.1} r={1.6} fill="rgba(255,255,255,0.35)" />
						<Glyph color={t.color} size={1.35} fill="rgba(255,255,255,0.95)" />
					</g>
				)
			})}
			{active?.burst && (
				<Burst
					key={`burst-${active.seq}`}
					x={tokens.find(t => t.moving)?.x ?? 75}
					y={tokens.find(t => t.moving)?.y ?? 75}
					kind={active.burst}
				/>
			)}
		</svg>
	)
}

function Burst({ x, y, kind }: { x: number; y: number; kind: 'capture' | 'home' }) {
	if (kind === 'capture')
		return (
			<g transform={`translate(${x} ${y})`} pointerEvents="none">
				<circle r={2} fill="none" stroke="#ffffff" strokeWidth={1.4}>
					<animate attributeName="r" from="2" to="13" dur="0.45s" fill="freeze" />
					<animate attributeName="opacity" from="1" to="0" dur="0.45s" fill="freeze" />
				</circle>
				<circle r={2} fill="none" stroke="#e5484d" strokeWidth={1}>
					<animate attributeName="r" from="1" to="9" dur="0.35s" fill="freeze" />
					<animate attributeName="opacity" from="1" to="0" dur="0.35s" fill="freeze" />
				</circle>
			</g>
		)
	return (
		<g transform={`translate(${x} ${y})`} pointerEvents="none">
			{Array.from({ length: 10 }, (_, i) => {
				const a = (Math.PI * 2 * i) / 10
				return (
					<circle key={i} r={1} fill={i % 2 ? '#f2b544' : '#ffffff'}>
						<animate attributeName="cx" from="0" to={Math.cos(a) * 12} dur="0.6s" fill="freeze" />
						<animate attributeName="cy" from="0" to={Math.sin(a) * 12} dur="0.6s" fill="freeze" />
						<animate attributeName="opacity" from="1" to="0" dur="0.6s" fill="freeze" />
					</circle>
				)
			})}
		</g>
	)
}

export function BoardFrame({ children, className }: { children: React.ReactNode; className?: string }) {
	return <div className={cn('relative mx-auto w-full', className)}>{children}</div>
}
