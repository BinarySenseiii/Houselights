'use client'

import { ArrowLeft, Repeat, Trophy, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { UserAvatar } from '@/components/user/user-avatar'
import { homeCount, standings, type LudoAction, type LudoTable } from '@/features/ludo/engine'
import { ColorMark, SWATCH } from './palette'

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
	left: (i * 37) % 100,
	delay: ((i * 53) % 40) / 40,
	drift: ((i * 29) % 120) - 60,
	color: ['#e5484d', '#2fa36b', '#f0ac0a', '#3b82e6', '#ffffff'][i % 5],
	size: 5 + (i % 4) * 2,
}))

export function LudoVictory({
	table,
	me,
	names,
	photos,
	pending,
	act,
	onReturn,
}: {
	table: LudoTable
	me: string | null
	names: (uid: string) => string
	photos: (uid: string) => string
	pending: LudoAction['type'] | null
	act: (action: LudoAction) => void
	onReturn: React.ReactNode
}) {
	const match = table.match!
	const winner = match.winner
	const order = standings(match)
	const seated = table.seats.some(s => s.uid === me)
	const voted = !!me && table.rematch.includes(me)
	const color = winner ? match.colors[winner] : null

	return (
		<div className="absolute inset-0 z-20 grid place-items-center overflow-hidden rounded-2xl bg-black/70 p-3 backdrop-blur-sm">
			<div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-full motion-reduce:hidden">
				{CONFETTI.map((c, i) => (
					<span
						key={i}
						className="absolute top-0 block animate-[ludo-confetti_2.6s_ease-in_infinite] rounded-[2px]"
						style={
							{
								left: `${c.left}%`,
								width: c.size,
								height: c.size * 0.45,
								background: c.color,
								animationDelay: `${c.delay * 2.6}s`,
								'--drift': `${c.drift}px`,
							} as React.CSSProperties
						}
					/>
				))}
			</div>
			<div
				role="dialog"
				aria-labelledby="ludo-winner"
				className="relative w-full max-w-sm animate-[ludo-pop_0.35s_ease-out] rounded-3xl border border-white/10 bg-card/95 p-5 text-center shadow-2xl"
			>
				<Trophy className="mx-auto size-8 text-bulb" aria-hidden />
				{winner ? (
					<>
						<div className="relative mx-auto mt-3 w-fit">
							<div
								className="rounded-full p-1"
								style={{
									background: color
										? `conic-gradient(${SWATCH[color].fill}, #f2b544, ${SWATCH[color].fill})`
										: undefined,
								}}
							>
								<UserAvatar
									name={names(winner)}
									photo={photos(winner)}
									size="lg"
									className="size-16 border-2 border-card"
								/>
							</div>
						</div>
						<h2 id="ludo-winner" className="mt-3 font-display text-4xl">
							{winner === me ? 'You win!' : `${names(winner)} wins!`}
						</h2>
					</>
				) : (
					<h2 id="ludo-winner" className="mt-3 font-display text-4xl">
						Game over
					</h2>
				)}
				<ol className="mt-4 space-y-1.5 text-left" aria-label="Final standings">
					{order.map((uid, i) => (
						<li key={uid} className="flex items-center gap-2 rounded-xl bg-white/[0.04] px-2.5 py-1.5 text-sm">
							<span className="w-5 font-mono text-xs text-muted-foreground tabular-nums">{i + 1}.</span>
							<ColorMark color={match.colors[uid]} className="size-4" />
							<span className="min-w-0 flex-1 truncate">{uid === me ? 'You' : names(uid)}</span>
							<span className="font-mono text-xs text-muted-foreground tabular-nums">
								{homeCount(match, uid)}/4 home
							</span>
						</li>
					))}
				</ol>
				<div className="mt-5 flex flex-col gap-2">
					{seated && (
						<Button size="lg" disabled={voted || !!pending} onClick={() => act({ type: 'rematch' })}>
							{pending === 'rematch' ? <Spinner /> : <Repeat />}
							{voted
								? `Waiting for the others (${table.rematch.length}/${table.seats.length})`
								: `Rematch (${table.rematch.length}/${table.seats.length} in)`}
						</Button>
					)}
					{table.hostUid === me && (
						<Button variant="secondary" disabled={!!pending} onClick={() => act({ type: 'lobby' })}>
							<Undo2 /> Back to the lobby
						</Button>
					)}
					{onReturn}
				</div>
			</div>
		</div>
	)
}

export function ReturnLabel() {
	return (
		<>
			<ArrowLeft /> Return to Movie Night
		</>
	)
}
