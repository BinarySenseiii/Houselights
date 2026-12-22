'use client'

import {
	VOICE_MAX_BYTES,
	VOICE_MAX_SECONDS,
	VOICE_MIN_SECONDS,
	pickRecorderMime,
	toWave,
} from '@/features/movie-night/chat-media'
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Recording {
	blob: Blob
	duration: number
	wave: number[]
	mime: string
}

export type RecorderProblem = 'unsupported' | 'denied' | 'no-mic' | 'too-short' | 'failed'

type State =
	| { status: 'idle' }
	| { status: 'starting' }
	| { status: 'recording'; startedAt: number }
	| { status: 'review'; recording: Recording }

export const recordingSupported = () =>
	typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

// Speech at this rate is clear and small: two minutes is about 480 KB.
const BITS_PER_SECOND = 32_000
const SAMPLE_MS = 80

/**
 * Records a voice note with the browser's MediaRecorder. While recording it samples loudness for the waveform
 * and the live level meter; it stops by itself at the length or size limit.
 */
export const useVoiceRecorder = (onProblem: (p: RecorderProblem) => void) => {
	const [state, setState] = useState<State>({ status: 'idle' })
	const [elapsed, setElapsed] = useState(0)
	const [level, setLevel] = useState(0)

	const recorder = useRef<MediaRecorder | null>(null)
	const stream = useRef<MediaStream | null>(null)
	const audioCtx = useRef<AudioContext | null>(null)
	const timer = useRef<ReturnType<typeof setInterval> | null>(null)
	const chunks = useRef<Blob[]>([])
	const bytes = useRef(0)
	const levels = useRef<number[]>([])
	const startedAt = useRef(0)
	const keep = useRef(true)
	const problemRef = useRef(onProblem)
	useEffect(() => {
		problemRef.current = onProblem
	})

	const release = useCallback(() => {
		if (timer.current) clearInterval(timer.current)
		timer.current = null
		stream.current?.getTracks().forEach(t => t.stop())
		stream.current = null
		audioCtx.current?.close().catch(() => undefined)
		audioCtx.current = null
		setLevel(0)
	}, [])

	const stop = useCallback(() => {
		const r = recorder.current
		if (r && r.state !== 'inactive') r.stop()
	}, [])

	const start = useCallback(async () => {
		if (!recordingSupported()) return problemRef.current('unsupported')
		if (state.status === 'recording' || state.status === 'starting') return
		setState({ status: 'starting' })
		try {
			const media = await navigator.mediaDevices.getUserMedia({
				audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
			})
			stream.current = media
			const mime = pickRecorderMime(t => MediaRecorder.isTypeSupported(t))
			const r = new MediaRecorder(
				media,
				mime ? { mimeType: mime, audioBitsPerSecond: BITS_PER_SECOND } : { audioBitsPerSecond: BITS_PER_SECOND },
			)
			recorder.current = r
			chunks.current = []
			bytes.current = 0
			levels.current = []
			keep.current = true

			// Loudness, for the meter and the waveform.
			const Ctx =
				window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
			let analyser: AnalyserNode | null = null
			if (Ctx) {
				const ctx = new Ctx()
				audioCtx.current = ctx
				analyser = ctx.createAnalyser()
				analyser.fftSize = 512
				ctx.createMediaStreamSource(media).connect(analyser)
			}
			const samples = analyser ? new Uint8Array(analyser.fftSize) : null

			r.ondataavailable = e => {
				if (!e.data.size) return
				chunks.current.push(e.data)
				bytes.current += e.data.size
				// Leave room for the last piece of audio still to come.
				if (bytes.current > VOICE_MAX_BYTES - 40_000) stop()
			}
			r.onstop = () => {
				const duration = (performance.now() - startedAt.current) / 1000
				const type = r.mimeType || mime || 'audio/webm'
				const blob = new Blob(chunks.current, { type })
				release()
				recorder.current = null
				if (!keep.current) return setState({ status: 'idle' })
				if (duration < VOICE_MIN_SECONDS || blob.size === 0) {
					setState({ status: 'idle' })
					return problemRef.current('too-short')
				}
				if (blob.size > VOICE_MAX_BYTES) {
					setState({ status: 'idle' })
					return problemRef.current('failed')
				}
				setState({
					status: 'review',
					recording: {
						blob,
						duration: Math.min(duration, VOICE_MAX_SECONDS),
						wave: toWave(levels.current),
						mime: type.slice(0, 60),
					},
				})
			}
			r.onerror = () => {
				keep.current = false
				release()
				setState({ status: 'idle' })
				problemRef.current('failed')
			}

			r.start(1000)
			startedAt.current = performance.now()
			setElapsed(0)
			setState({ status: 'recording', startedAt: startedAt.current })
			timer.current = setInterval(() => {
				const secs = (performance.now() - startedAt.current) / 1000
				setElapsed(secs)
				if (analyser && samples) {
					analyser.getByteTimeDomainData(samples)
					let sum = 0
					for (let i = 0; i < samples.length; i++) {
						const v = (samples[i] - 128) / 128
						sum += v * v
					}
					const rms = Math.min(1, Math.sqrt(sum / samples.length) * 3)
					levels.current.push(rms)
					setLevel(rms)
				}
				if (secs >= VOICE_MAX_SECONDS) stop()
			}, SAMPLE_MS)
		} catch (err) {
			release()
			setState({ status: 'idle' })
			const name = (err as { name?: string })?.name
			problemRef.current(
				name === 'NotAllowedError' || name === 'SecurityError'
					? 'denied'
					: name === 'NotFoundError'
						? 'no-mic'
						: 'failed',
			)
		}
	}, [release, state.status, stop])

	/** Stops and throws the recording away. */
	const cancel = useCallback(() => {
		keep.current = false
		const r = recorder.current
		if (r && r.state !== 'inactive') r.stop()
		else {
			release()
			setState({ status: 'idle' })
		}
	}, [release])

	/** Leaves the preview without sending. */
	const discard = useCallback(() => setState({ status: 'idle' }), [])

	// Never leave the microphone on after the chat goes away.
	useEffect(
		() => () => {
			keep.current = false
			const r = recorder.current
			if (r && r.state !== 'inactive') r.stop()
			stream.current?.getTracks().forEach(t => t.stop())
			audioCtx.current?.close().catch(() => undefined)
			if (timer.current) clearInterval(timer.current)
		},
		[],
	)

	return { state, elapsed, level, start, stop, cancel, discard }
}
