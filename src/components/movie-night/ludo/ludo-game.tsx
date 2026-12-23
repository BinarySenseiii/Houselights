'use client'

import { Dices, Eye, LogOut, Square, Volume2, VolumeX, WifiOff, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useNow } from '@/hooks/use-now'
import { distanceHome, type LudoColor } from '@/features/ludo/board'
import {
	currentPlayer,
	homeCount,
	legalMoves,
	progressOf,
	type LudoAction,
	type LudoEvent,
} from '@/features/ludo/engine'
import { playLudoSound, useSoundPreference, type LudoSound } from '@/features/ludo/sound'
import { messageFor, useLudo } from '@/features/ludo/use-ludo'
import { useMoveAnimation } from '@/features/ludo/use-move-animation'
import { useReactions } from '@/features/ludo/use-reactions'
import { cn } from '@/lib/utils'
import { LudoBoard } from './ludo-board'
import { LudoDice, useRollAnimation } from './ludo-dice'
import { LudoLobby } from './ludo-lobby'
import { FloatingReactions, ReactionBar } from './ludo-reactions'
import { LudoVictory } from './ludo-victory'
import { ColorMark, SWATCH } from './palette'
import { SeatCard } from './seat-card'

const CORNERS: { color: LudoColor; align: 'start' | 'end' }[][] = [
	[
		{ color: 'red', align: 'start' },
		{ color: 'green', align: 'end' },
	],
	[
		{ color: 'blue', align: 'start' },
		{ color: 'yellow', align: 'end' },
	],
]

export interface LudoGameProps {
	nightId: string
	variant: 'page' | 'panel'
	moviePlaying?: boolean
	host: { uid: string; name: string }
	invite: { path: string; open: boolean }
	returnTo: React.ReactNode
	onClose?: () => void
}

export function LudoGame({ nightId, variant, moviePlaying = false, host, invite, returnTo, onClose }: LudoGameProps) {
	const ludo = useLudo(nightId)
	const { ready, offline, configured, pending, send, serverNow, me } = ludo
	const stored = ludo.table
	const table = useMemo(() => ({ ...stored, hostUid: host.uid }), [stored, host.uid])
	const { reactions, send: react } = useReactions(nightId, true)
	const [soundOn, setSoundOn] = useSoundPreference()
	const audible = soundOn && !moviePlaying
	const narrow = useMediaQuery('(max-width: 640px)')
	const compact = variant === 'panel'
	const tight = compact || narrow
	const match = table.match
	useNow(250)

	const play = useCallback((sound: LudoSound) => audible && playLudoSound(sound), [audible])

	const act = useCallback(
		async (action: LudoAction) => {
			const result = await send(action)
			if (!result.ok && !result.quiet) toast.error(messageFor(result.error))
		},
		[send],
	)

	const anim = useMoveAnimation(match, kind => play(kind))
	const rolling = useRollAnimation(match?.lastRoll ?? null, () => play('dice'))

	const seatOf = (uid: string) => table.seats.find(s => s.uid === uid)
	const names = (uid: string) => seatOf(uid)?.name ?? 'Player'
	const photos = (uid: string) => seatOf(uid)?.photo ?? ''

	const current = match ? currentPlayer(match) : null
	const playing = table.status === 'playing' && !!match
	const busy = rolling || anim.animating
	const myTurn = playing && !!me && current === me
	const canRoll = myTurn && match!.dice === null && !pending && !busy
	const movable = myTurn && match!.dice !== null && !busy && !pending ? legalMoves(match!, me!, match!.dice) : []
	const watching = (table.status !== 'lobby' && !!me && !match?.order.includes(me)) || false

	const heard = useRef<number | null>(null)
	useEffect(() => {
		if (!ready) return
		const latest = table.events.at(-1)?.seq ?? 0
		if (heard.current === null) {
			heard.current = latest
			return
		}
		const fresh = table.events.filter(e => e.seq > heard.current!)
		heard.current = latest
		for (const e of fresh) {
			if (e.kind === 'join' && e.uid !== me) play('join')
			if (e.kind === 'win') play('win')
			if ((e.kind === 'forfeit' || e.kind === 'no-move') && e.uid === me) play('nope')
		}
	}, [ready, table.events, me, play])

	const turnKey = myTurn && match!.dice === null ? match!.turnEndsAt : null
	useEffect(() => {
		if (turnKey !== null) play('turn')
	}, [turnKey, play])

	const turnEndsAt = match?.turnEndsAt ?? 0
	const turnIndex = match?.turn ?? 0
	const order = match?.order
	useEffect(() => {
		if (table.status !== 'playing' || !order || !me) return
		const next = order[(turnIndex + 1) % order.length]
		const extra = me === next ? 0 : order.includes(me) ? 2500 : 5000
		const timer = setTimeout(() => void send({ type: 'timeout' }), Math.max(0, turnEndsAt - serverNow()) + 700 + extra)
		return () => clearTimeout(timer)
	}, [table.status, table.seq, turnEndsAt, turnIndex, order, me, serverNow, send])

	const [confirmEnd, setConfirmEnd] = useState(false)

	const header = (
		<div className="flex items-center justify-between gap-3">
			<div className="flex min-w-0 items-center gap-2">
				<Dices className="size-5 shrink-0 text-bulb" aria-hidden />
				<h2 className={cn('font-display leading-none', compact ? 'text-2xl' : 'text-3xl')}>Ludo</h2>
				<Badge variant={table.status === 'playing' ? 'default' : 'outline'} className="shrink-0">
					{table.status === 'playing' ? 'Live' : table.status === 'done' ? 'Finished' : 'Lobby'}
				</Badge>
				{offline && (
					<Badge variant="outline" className="shrink-0 gap-1 border-amber-500/40 text-amber-400">
						<WifiOff /> Reconnecting
					</Badge>
				)}
			</div>
			<div className="flex items-center gap-1">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-pressed={soundOn}
							aria-label={soundOn ? 'Turn game sounds off' : 'Turn game sounds on'}
							onClick={() => setSoundOn(!soundOn)}
						>
							{audible ? <Volume2 /> : <VolumeX />}
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{moviePlaying && soundOn ? 'Muted while the film plays' : soundOn ? 'Sounds on' : 'Sounds off'}
					</TooltipContent>
				</Tooltip>
				{onClose && (
					<Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close Ludo">
						<X />
					</Button>
				)}
			</div>
		</div>
	)

	if (configured === false)
		return (
			<Shell compact={compact}>
				{header}
				<p className="mt-4 text-sm text-muted-foreground">
					Ludo isn’t switched on for this site yet. Whoever runs Houselights needs to add a Firebase service account
					key, as the README’s “Ludo” section explains.
				</p>
			</Shell>
		)

	if (!ready)
		return (
			<Shell compact={compact}>
				{header}
				<Skeleton className="mt-4 aspect-square w-full rounded-2xl" />
			</Shell>
		)

	if (table.status === 'lobby' || !match)
		return (
			<Shell compact={compact}>
				{header}
				<div className="mt-4">
					<LudoLobby
						table={table}
						hostName={host.name}
						me={me}
						pending={pending}
						act={act}
						invite={invite}
						compact={compact}
					/>
				</div>
				<EventFeed events={table.events} compact />
			</Shell>
		)

	const diceOwner = rolling ? (match.lastRoll?.uid ?? current) : current
	const diceValue = match.lastRoll && match.lastRoll.uid === diceOwner ? match.lastRoll.value : null
	const timer = playing ? Math.max(0, (match.turnEndsAt - serverNow()) / (table.settings.turnSeconds * 1000)) : null
	const secondsLeft = playing ? Math.max(0, Math.ceil((match.turnEndsAt - serverNow()) / 1000)) : 0
	const lastRoll = match.lastRoll
	const setback = lastRoll && lastRoll.seq === table.seq && (lastRoll.noMove || lastRoll.forfeited) ? lastRoll : null

	const status = (() => {
		if (table.status === 'done')
			return match.winner ? `${match.winner === me ? 'You' : names(match.winner)} won!` : 'Game over'
		if (rolling) return `${diceOwner === me ? 'You' : names(diceOwner ?? '')} rolled…`
		if (anim.animating && anim.active) return `${anim.active.uid === me ? 'You' : names(anim.active.uid)} moving…`
		if (myTurn)
			return match.dice === null
				? lastRoll?.uid === me && lastRoll.value === 6 && !lastRoll.forfeited
					? 'A 6! Roll again.'
					: 'Your turn. Tap the dice.'
				: `You rolled ${match.dice}. Pick a glowing piece.`
		return `${names(current ?? '')}’s turn${match.dice !== null ? `: rolled ${match.dice}` : ''}`
	})()

	const seatFor = (color: LudoColor) => {
		const uid = match.order.find(u => match.colors[u] === color)
		return uid ?? null
	}

	const corner = (color: LudoColor, align: 'start' | 'end') => {
		const uid = seatFor(color)
		if (!uid) return <div key={color} aria-hidden />
		const active = playing && uid === current
		return (
			<SeatCard
				key={color}
				name={names(uid)}
				photo={photos(uid)}
				color={color}
				you={uid === me}
				host={uid === table.hostUid}
				active={active}
				timer={active ? timer : null}
				home={homeCount(match, uid)}
				progress={progressOf(match, uid)}
				away={(match.missed[uid] ?? 0) > 0}
				compact={tight}
				align={align}
			>
				{uid === diceOwner && playing && (
					<LudoDice
						value={diceValue}
						rolling={rolling}
						canRoll={uid === me && canRoll}
						onRoll={() => act({ type: 'roll' })}
						size={tight ? 38 : 50}
						tint={SWATCH[color].fill}
					/>
				)}
			</SeatCard>
		)
	}

	const board = (
		<div className="space-y-2.5">
			<div className="grid grid-cols-2 gap-2">{CORNERS[0].map(c => corner(c.color, c.align))}</div>
			<div className="relative">
				<LudoBoard
					match={match}
					me={me}
					movable={movable}
					dice={match.dice}
					active={anim.active}
					shown={anim.shown}
					names={names}
					onMove={piece => act({ type: 'move', piece })}
					current={playing ? current : null}
				/>
				<FloatingReactions
					reactions={reactions}
					names={(uid, fallback) => (uid === me ? 'You' : (seatOf(uid)?.name ?? fallback))}
				/>
				{table.status === 'done' && (
					<LudoVictory
						table={table}
						me={me}
						names={names}
						photos={photos}
						pending={pending}
						act={act}
						onReturn={returnTo}
					/>
				)}
			</div>
			<div className="grid grid-cols-2 gap-2">{CORNERS[1].map(c => corner(c.color, c.align))}</div>
		</div>
	)

	const controls = (
		<div className="space-y-3">
			<div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
				<p className="font-display text-2xl leading-tight" aria-live="polite">
					{status}
				</p>
				{playing && !busy && (
					<p className="text-xs text-muted-foreground tabular-nums">{secondsLeft}s left in this turn</p>
				)}
				{setback && (
					<p className="mt-1 text-sm text-amber-400" role="status">
						{setback.forfeited
							? `${setback.uid === me ? 'You' : names(setback.uid)} rolled three 6s and lost the turn.`
							: `${setback.uid === me ? 'You' : names(setback.uid)} rolled ${setback.value}: no piece could move.`}
					</p>
				)}
				{movable.length > 0 && (
					<div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Pieces you can move">
						{movable.map(piece => {
							const progress = match.pieces[me!][piece]
							return (
								<Button key={piece} size="sm" variant="secondary" onClick={() => act({ type: 'move', piece })}>
									<ColorMark color={match.colors[me!]} className="size-3.5" /> Piece {piece + 1}
									<span className="text-muted-foreground">
										{progress < 0 ? 'out of base' : `${distanceHome(progress)} to go`}
									</span>
								</Button>
							)
						})}
					</div>
				)}
				{watching && (
					<p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
						<Eye className="size-4" aria-hidden /> You’re watching. Seats open again when this game ends.
					</p>
				)}
			</div>
			<ReactionBar onReact={emoji => react(emoji).catch(() => toast.error('Your reaction didn’t send.'))} />
			<EventFeed events={table.events} compact={compact} />
			{table.status === 'playing' && (
				<div className="flex flex-wrap gap-2">
					{match.order.includes(me ?? '') && (
						<Button size="sm" variant="ghost" disabled={!!pending} onClick={() => act({ type: 'leave' })}>
							<LogOut /> Leave game
						</Button>
					)}
					{table.hostUid === me && (
						<Button
							size="sm"
							variant={confirmEnd ? 'destructive' : 'ghost'}
							disabled={!!pending}
							onClick={() => {
								if (!confirmEnd) return setConfirmEnd(true)
								setConfirmEnd(false)
								act({ type: 'lobby' })
							}}
							onBlur={() => setConfirmEnd(false)}
						>
							<Square /> {confirmEnd ? 'Tap again to end the game' : 'End game for everyone'}
						</Button>
					)}
				</div>
			)}
		</div>
	)

	return (
		<Shell compact={compact}>
			{header}
			<div
				className={cn('mt-4', compact ? 'space-y-4' : 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]')}
			>
				<div className={cn(!compact && 'mx-auto w-full max-w-[min(100%,calc(100dvh-14rem))] min-w-0')}>{board}</div>
				{controls}
			</div>
		</Shell>
	)
}

function Shell({ compact, children }: { compact: boolean; children: React.ReactNode }) {
	return (
		<section
			aria-label="Ludo"
			className={cn('rounded-2xl border bg-card text-card-foreground', compact ? 'p-3.5' : 'p-4 sm:p-6')}
		>
			{children}
		</section>
	)
}

const ICON: Partial<Record<LudoEvent['kind'], string>> = {
	join: '👋',
	leave: '🚪',
	start: '🎲',
	capture: '💥',
	home: '🏠',
	win: '🏆',
	forfeit: '🎲',
	'no-move': '🤷',
	timeout: '⏰',
	removed: '⏰',
	rematch: '🔁',
	lobby: '↩️',
}

function EventFeed({ events, compact }: { events: LudoEvent[]; compact: boolean }) {
	const recent = [...events].reverse().slice(0, compact ? 3 : 6)
	if (recent.length === 0) return null
	return (
		<section aria-label="What just happened" className="mt-1">
			<ul className="space-y-1 text-sm">
				{recent.map((e, i) => (
					<li key={`${e.seq}-${i}`} className={cn('flex gap-2', i > 0 && 'text-muted-foreground')}>
						<span aria-hidden>{ICON[e.kind] ?? '•'}</span>
						<span>{e.text}</span>
					</li>
				))}
			</ul>
		</section>
	)
}
