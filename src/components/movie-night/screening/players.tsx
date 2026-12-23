'use client'

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { type SyncPlayer } from '@/features/movie-night/screening-sync'

export type PlayerHandle = SyncPlayer

interface PlayerEvents {
	controls: boolean
	onChange?: (playing: boolean, position: number) => void
	onError?: (message: string | null) => void
	onReady?: () => void
}

const STALL_MS = 25_000
const STALLED =
	'This video is taking a long time to load. It will start by itself if it arrives; if not, check the link still works.'
const SEEK_JUMP_S = 2

export const VideoFilePlayer = forwardRef<PlayerHandle, PlayerEvents & { src: string; poster?: string }>(
	function VideoFilePlayer({ src, poster, controls, onChange, onError, onReady }, ref) {
		const video = useRef<HTMLVideoElement>(null)
		const mounted = useRef(false)
		useLayoutEffect(() => {
			mounted.current = true
			return () => {
				mounted.current = false
			}
		}, [])
		const errorRef = useRef(onError)
		useEffect(() => {
			errorRef.current = onError
		})

		useEffect(() => {
			const timer = window.setTimeout(() => {
				if ((video.current?.readyState ?? 0) < 1) errorRef.current?.(STALLED)
			}, STALL_MS)
			return () => window.clearTimeout(timer)
		}, [src])

		useImperativeHandle(ref, () => ({
			getTime: () => video.current?.currentTime ?? 0,
			isPaused: () => video.current?.paused ?? true,
			play: async () => {
				if (!video.current) return true
				try {
					await video.current.play()
					return true
				} catch {
					return false
				}
			},
			pause: () => video.current?.pause(),
			seek: seconds => {
				if (video.current) video.current.currentTime = seconds
			},
			getDuration: () => {
				const d = video.current?.duration ?? 0
				return Number.isFinite(d) ? d : 0
			},
		}))

		const emit = () => {
			const v = video.current
			if (mounted.current && v?.isConnected) onChange?.(!v.paused, v.currentTime)
		}

		return (
			<video
				ref={video}
				src={src}
				poster={poster}
				controls={controls}
				playsInline
				preload="metadata"
				className="h-full w-full bg-black"
				onPlay={emit}
				onPause={emit}
				onSeeked={emit}
				onLoadedMetadata={() => {
					onError?.(null)
					onReady?.()
				}}
				onError={() => onError?.('This video couldn’t be loaded. The link may have expired or been made private.')}
			/>
		)
	},
)

declare global {
	interface Window {
		YT?: {
			Player: new (el: HTMLElement, options: Record<string, unknown>) => YTPlayer
			PlayerState: Record<string, number>
		}
		onYouTubeIframeAPIReady?: () => void
	}
}

interface YTPlayer {
	getCurrentTime: () => number
	getPlayerState: () => number
	playVideo: () => void
	pauseVideo: () => void
	seekTo: (seconds: number, allowSeekAhead: boolean) => void
	getDuration: () => number
	destroy: () => void
}

const YT_PLAYING = 1
const YT_PAUSED = 2
const YT_BUFFERING = 3

let apiPromise: Promise<void> | null = null
const loadYouTubeApi = () => {
	if (typeof window === 'undefined') return Promise.resolve()
	if (window.YT?.Player) return Promise.resolve()
	apiPromise ??= new Promise<void>(resolve => {
		const previous = window.onYouTubeIframeAPIReady
		window.onYouTubeIframeAPIReady = () => {
			previous?.()
			resolve()
		}
		const script = document.createElement('script')
		script.src = 'https://www.youtube.com/iframe_api'
		script.async = true
		document.head.appendChild(script)
	})
	return apiPromise
}

const YT_ERRORS: Record<number, string> = {
	2: 'That isn’t a valid YouTube video.',
	5: 'This video can’t be played in this browser.',
	100: 'This video was removed or made private.',
	101: 'The owner of this video doesn’t allow it to be played on other sites.',
	150: 'The owner of this video doesn’t allow it to be played on other sites.',
}

export const YouTubePlayer = forwardRef<PlayerHandle, PlayerEvents & { videoId: string }>(function YouTubePlayer(
	{ videoId, controls, onChange, onError, onReady },
	ref,
) {
	const host = useRef<HTMLDivElement>(null)
	const player = useRef<YTPlayer | null>(null)
	const [ready, setReady] = useState(false)
	const events = useRef({ onChange, onError, onReady })
	useEffect(() => {
		events.current = { onChange, onError, onReady }
	})

	useEffect(() => {
		let cancelled = false
		let instance: YTPlayer | null = null
		loadYouTubeApi().then(() => {
			if (cancelled || !host.current || !window.YT) return
			const el = document.createElement('div')
			host.current.appendChild(el)
			instance = new window.YT.Player(el, {
				videoId,
				width: '100%',
				height: '100%',
				host: 'https://www.youtube-nocookie.com',
				playerVars: {
					controls: controls ? 1 : 0,
					disablekb: controls ? 0 : 1,
					rel: 0,
					playsinline: 1,
					modestbranding: 1,
				},
				events: {
					onReady: () => {
						if (cancelled) return
						player.current = instance
						setReady(true)
						events.current.onReady?.()
					},
					onError: (e: { data: number }) =>
						events.current.onError?.(YT_ERRORS[e.data] ?? 'YouTube couldn’t play this video.'),
					onStateChange: (e: { data: number }) => {
						if (e.data === YT_PLAYING || e.data === YT_PAUSED)
							events.current.onChange?.(e.data === YT_PLAYING, player.current?.getCurrentTime() ?? 0)
					},
				},
			})
		})
		return () => {
			cancelled = true
			instance?.destroy()
			instance = null
			player.current = null
			setReady(false)
		}
	}, [videoId, controls])

	useEffect(() => {
		if (!ready || !controls) return
		let lastTime = player.current?.getCurrentTime() ?? 0
		let lastAt = Date.now()
		const t = setInterval(() => {
			const p = player.current
			if (!p) return
			const now = Date.now()
			const time = p.getCurrentTime()
			const playing = p.getPlayerState() === YT_PLAYING
			const expected = lastTime + (playing ? (now - lastAt) / 1000 : 0)
			if (Math.abs(time - expected) > SEEK_JUMP_S) events.current.onChange?.(playing, time)
			lastTime = time
			lastAt = now
		}, 1000)
		return () => clearInterval(t)
	}, [ready, controls])

	useImperativeHandle(ref, () => ({
		getTime: () => player.current?.getCurrentTime() ?? 0,
		isPaused: () => (player.current?.getPlayerState() ?? YT_PAUSED) !== YT_PLAYING,
		play: async () => {
			if (!player.current) return true
			player.current.playVideo()
			await new Promise(r => setTimeout(r, 700))
			const state = player.current?.getPlayerState()
			return state === YT_PLAYING || state === YT_BUFFERING
		},
		pause: () => player.current?.pauseVideo(),
		seek: seconds => player.current?.seekTo(seconds, true),
		getDuration: () => player.current?.getDuration?.() ?? 0,
	}))

	return <div ref={host} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full [&>div]:h-full [&>div]:w-full" />
})
