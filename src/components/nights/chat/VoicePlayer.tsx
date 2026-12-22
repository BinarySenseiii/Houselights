import { WAVE_MAX, formatDuration } from '@/features/nights/chatMedia'
import { ActionIcon, Loader, Text } from '@mantine/core'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { BsPauseFill, BsPlayFill } from 'react-icons/bs'

// One voice note plays at a time: starting another pauses this one.
let playing: HTMLAudioElement | null = null

type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

/**
 * A voice note: play/pause, a waveform that fills as it plays (click or use arrow keys on it to jump), and the
 * time. The audio is fetched on the first press of play, then kept for this visit.
 */
const VoicePlayer = ({
	duration,
	wave,
	load,
	accent = 'var(--mantine-color-red-6, #fa5252)',
	compact,
}: {
	duration: number
	wave: number[]
	/** Returns the audio; called once, on first play. */
	load: () => Promise<Blob>
	accent?: string
	compact?: boolean
}) => {
	const audio = useRef<HTMLAudioElement | null>(null)
	const url = useRef<string | null>(null)
	const frame = useRef<number | null>(null)
	const [status, setStatus] = useState<Status>('idle')
	const [position, setPosition] = useState(0)

	const stopTicking = () => {
		if (frame.current !== null) cancelAnimationFrame(frame.current)
		frame.current = null
	}
	const tick = useCallback(() => {
		if (audio.current) setPosition(Math.min(duration, audio.current.currentTime))
		frame.current = requestAnimationFrame(tick)
	}, [duration])

	useEffect(
		() => () => {
			stopTicking()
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
			stopTicking()
			frame.current = requestAnimationFrame(tick)
		}
		a.onpause = () => {
			stopTicking()
			setStatus(s => (s === 'error' ? s : 'paused'))
			if (audio.current) setPosition(Math.min(duration, audio.current.currentTime))
		}
		a.onended = () => {
			stopTicking()
			setStatus('paused')
			setPosition(0)
			a.currentTime = 0
			if (playing === a) playing = null
		}
		a.onerror = () => {
			stopTicking()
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
	const busy = status === 'loading'

	return (
		<div className="flex min-w-0 items-center gap-2.5" style={{ width: compact ? undefined : 240, maxWidth: '100%' }}>
			<ActionIcon
				size={34}
				radius="xl"
				variant="filled"
				color="red"
				onClick={toggle}
				disabled={busy}
				aria-label={status === 'playing' ? 'Pause voice note' : 'Play voice note'}
			>
				{busy ? <Loader size={14} color="white" /> : status === 'playing' ? <BsPauseFill size={16} /> : <BsPlayFill size={18} className="ml-0.5" />}
			</ActionIcon>
			<div className="min-w-0 flex-1">
				<div
					role="slider"
					tabIndex={0}
					aria-label="Voice note position"
					aria-valuemin={0}
					aria-valuemax={Math.round(duration)}
					aria-valuenow={Math.round(position)}
					aria-valuetext={`${formatDuration(position)} of ${formatDuration(duration)}`}
					className="flex h-7 cursor-pointer items-center gap-[2px] rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500"
					onClick={e => {
						const rect = e.currentTarget.getBoundingClientRect()
						seekTo((e.clientX - rect.left) / rect.width)
					}}
					onKeyDown={e => {
						if (e.key === 'ArrowRight') seekTo((position + 5) / duration)
						else if (e.key === 'ArrowLeft') seekTo((position - 5) / duration)
						else if (e.key === ' ' || e.key === 'Enter') {
							e.preventDefault()
							toggle()
						} else return
						e.preventDefault()
					}}
				>
					{wave.map((v, i) => (
						<span
							key={i}
							className="block flex-1 rounded-full"
							style={{
								height: `${Math.max(12, (v / WAVE_MAX) * 100)}%`,
								minWidth: 2,
								background: (i + 0.5) / wave.length <= progress ? accent : 'var(--rr-muted)',
								opacity: (i + 0.5) / wave.length <= progress ? 1 : 0.55,
							}}
						/>
					))}
				</div>
				<Text size="xs" color={status === 'error' ? 'red' : 'dimmed'} className="tabular-nums" mt={1}>
					{status === 'error' ? 'This browser can’t play this voice note' : formatDuration(shown)}
				</Text>
			</div>
		</div>
	)
}

export default VoicePlayer
