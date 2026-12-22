'use client'

import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { WAVE_MAX, formatDuration } from '@/features/movie-night/chat-media'
import { cn } from '@/lib/utils'

// One voice note plays at a time: starting another pauses this one.
let playing: HTMLAudioElement | null = null

type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

/**
 * A voice note: play/pause, a waveform that fills as it plays (click it or use the arrow keys to jump), and
 * the time. The audio is fetched on the first press of play, then kept for this visit.
 */
export function VoicePlayer({
	duration,
	wave,
	load,
	className,
}: {
	duration: number
	wave: number[]
	load: () => Promise<Blob>
	className?: string
}) {
	const audio = useRef<HTMLAudioElement | null>(null)
	const url = useRef<string | null>(null)
	const [status, setStatus] = useState<Status>('idle')
	const [position, setPosition] = useState(0)

	// While playing, follow the audio's clock every frame so the progress bar moves smoothly.
	useEffect(() => {
		if (status !== 'playing') return
		let frame = 0
		const tick = () => {
			if (audio.current) setPosition(Math.min(duration, audio.current.currentTime))
			frame = requestAnimationFrame(tick)
		}
		frame = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(frame)
	}, [status, duration])

	useEffect(
		() => () => {
			const a = audio.current
			if (a) {
				a.pause()
				if (playing === a) playing = null
			}
			if (url.current) URL.revokeObjectURL(url.current)
		},
		[],
	)

	const ensureAudio = async () => {
		if (audio.current) return audio.current
		setStatus('loading')
		const blob = await load()
		url.current = URL.createObjectURL(blob)
		const a = new Audio(url.current)
		a.preload = 'auto'
		a.onplay = () => {
			if (playing && playing !== a) playing.pause()
			playing = a
			setStatus('playing')
		}
		a.onpause = () => {
			setStatus(s => (s === 'error' ? s : 'paused'))
			setPosition(Math.min(duration, a.currentTime))
		}
		a.onended = () => {
			setStatus('paused')
			setPosition(0)
			a.currentTime = 0
			if (playing === a) playing = null
		}
		a.onerror = () => {
			setStatus('error')
		}
		audio.current = a
		return a
	}

	const toggle = async () => {
		try {
			const a = await ensureAudio()
			if (a.paused) await a.play()
			else a.pause()
		} catch (err) {
			console.error(err)
			setStatus('error')
		}
	}

	const seekTo = async (fraction: number) => {
		const target = Math.max(0, Math.min(1, fraction)) * duration
		setPosition(target)
		try {
			const a = await ensureAudio()
			a.currentTime = target
			if (a.paused) await a.play()
		} catch {
			setStatus('error')
		}
	}

	const progress = duration > 0 ? position / duration : 0
	const shown = status === 'playing' || position > 0 ? position : duration

	return (
		<div className={cn('flex w-60 max-w-full min-w-0 items-center gap-2.5', className)}>
			<Button
				size="icon"
				className="shrink-0 rounded-full"
				onClick={toggle}
				disabled={status === 'loading'}
				aria-label={status === 'playing' ? 'Pause voice note' : 'Play voice note'}
			>
				{status === 'loading' ? (
					<Spinner />
				) : status === 'playing' ? (
					<Pause className="fill-current" />
				) : (
					<Play className="ml-0.5 fill-current" />
				)}
			</Button>
			<div className="min-w-0 flex-1">
				<div
					role="slider"
					tabIndex={0}
					aria-label="Voice note position"
					aria-valuemin={0}
					aria-valuemax={Math.round(duration)}
					aria-valuenow={Math.round(position)}
					aria-valuetext={`${formatDuration(position)} of ${formatDuration(duration)}`}
					className="flex h-7 cursor-pointer items-center gap-[2px] rounded focus-visible:outline-2"
					onClick={e => {
						const rect = e.currentTarget.getBoundingClientRect()
						seekTo((e.clientX - rect.left) / rect.width)
					}}
					onKeyDown={e => {
						if (e.key === 'ArrowRight') seekTo((position + 5) / duration)
						else if (e.key === 'ArrowLeft') seekTo((position - 5) / duration)
						else if (e.key === ' ' || e.key === 'Enter') toggle()
						else return
						e.preventDefault()
					}}
				>
					{wave.map((v, i) => {
						const played = (i + 0.5) / wave.length <= progress
						return (
							<span
								key={i}
								className={cn(
									'block min-w-[2px] flex-1 rounded-full',
									played ? 'bg-primary' : 'bg-muted-foreground/45',
								)}
								style={{ height: `${Math.max(12, (v / WAVE_MAX) * 100)}%` }}
							/>
						)
					})}
				</div>
				<p
					className={cn(
						'mt-0.5 text-xs tabular-nums',
						status === 'error' ? 'text-destructive' : 'text-muted-foreground',
					)}
				>
					{status === 'error' ? 'This browser can’t play this voice note' : formatDuration(shown)}
				</p>
			</div>
		</div>
	)
}
