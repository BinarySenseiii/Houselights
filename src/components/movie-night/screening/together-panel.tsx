'use client'

import Image from 'next/image'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { expectedPosition, formatClock, type PlaybackState, type WatchSource } from '@/features/movie-night/playback'
import { can, type NightRole } from '@/features/movie-night/night-roles'

function useTick(ms: number) {
	const [, tick] = useState(0)
	useEffect(() => {
		const t = setInterval(() => tick(n => n + 1), ms)
		return () => clearInterval(t)
	}, [ms])
}

export function TogetherPanel({
	source,
	state,
	serverNow,
	canControl,
	role,
	onPlay,
	onPause,
	onRestart,
}: {
	source: WatchSource
	state: PlaybackState
	serverNow: () => number
	canControl: boolean
	role: NightRole
	onPlay: () => void
	onPause: () => void
	onRestart: () => void
}) {
	useTick(200)
	const canStart = can(role, 'start-screening')
	const now = serverNow()
	const counting = !!state.startsAt && state.startsAt > now
	const started = state.updatedAt > 0 && (state.playing || state.position > 0) && !counting
	const at = expectedPosition(state, now)
	const left = state.startsAt ? Math.ceil((state.startsAt - now) / 1000) : 0

	return (
		<div className="flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center">
			{source.poster && (
				<div className="relative hidden aspect-[2/3] w-20 overflow-hidden rounded-md shadow-2xl sm:block">
					<Image src={source.poster} alt="" fill sizes="80px" className="object-cover" />
				</div>
			)}
			<h2 className="text-3xl sm:text-4xl">{source.title}</h2>
			{counting ? (
				<>
					<p className="text-muted-foreground">Get it ready on your streaming service. Press play at zero.</p>
					<div
						className="font-display text-8xl leading-none font-extrabold text-primary tabular-nums"
						aria-live="assertive"
					>
						{left}
					</div>
				</>
			) : started ? (
				<>
					<div className="font-display text-6xl leading-none font-extrabold tabular-nums" aria-live="polite">
						{formatClock(at)}
					</div>
					<p className="font-medium">
						{state.playing ? 'Playing. Keep your player at this time.' : `Paused at ${formatClock(at)}. Pause yours.`}
					</p>
				</>
			) : (
				<p className="max-w-sm text-muted-foreground">
					{canStart
						? 'When everyone has it open, start the countdown.'
						: 'Open it on your streaming service. The host will start a countdown.'}
				</p>
			)}
			{canControl && (
				<div className="flex flex-wrap justify-center gap-2">
					{canStart && !started && !counting && <Button onClick={onRestart}>Start the 10-second countdown</Button>}
					{started && state.playing && (
						<Button variant="outline" onClick={onPause}>
							<Pause className="fill-current" /> Pause for everyone
						</Button>
					)}
					{started && !state.playing && (
						<Button onClick={onPlay}>
							<Play className="fill-current" /> Resume for everyone
						</Button>
					)}
					{canStart && started && (
						<Button variant="ghost" onClick={onRestart}>
							<RotateCcw /> Restart the countdown
						</Button>
					)}
				</div>
			)}
		</div>
	)
}
