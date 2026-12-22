'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

/** What the screening room needs from a player, whatever is behind it. */
export interface PlayerHandle {
	getTime: () => number
	isPaused: () => boolean
	/** Resolves false when the browser refuses to start playback without a click. */
	play: () => Promise<boolean>
	pause: () => void
	seek: (seconds: number) => void
}

interface PlayerEvents {
	/** Only for the person in control: fired when they play, pause or seek with the player's own controls. */
	onLocalChange?: (playing: boolean, position: number) => void
	/** A message to show under the player, or null once the problem has cleared. */
	onError?: (message: string | null) => void
	controls: boolean
}

/**
 * An HTML video player for a direct file. Changes made by the sync code are marked so the player's own
 * events don't echo them back as if the viewer had made them.
 */
const STALL_MS = 25_000
const STALLED =
	'This video is taking a long time to load. It will start by itself if it arrives; if not, check the link still works.'

export const VideoFilePlayer = forwardRef<PlayerHandle, PlayerEvents & { src: string; poster?: string }>(
	function VideoFilePlayer({ src, poster, controls, onLocalChange, onError }, ref) {
		const video = useRef<HTMLVideoElement>(null)
		const applying = useRef(0)
		const mark = () => {
			applying.current = Date.now()
		}
		const fromSync = () => Date.now() - applying.current < 800

		// A slow or unreachable file host would otherwise leave a black box with no explanation.
		useEffect(() => {
			const timer = window.setTimeout(() => {
				if ((video.current?.readyState ?? 0) < 1) onError?.(STALLED)
			}, STALL_MS)
			return () => window.clearTimeout(timer)
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [src])

		useImperativeHandle(ref, () => ({
			getTime: () => video.current?.currentTime ?? 0,
			isPaused: () => video.current?.paused ?? true,
			play: async () => {
				if (!video.current) return false
				mark()
				try {
					await video.current.play()
					return true
				} catch {
					return false
				}
			},
			pause: () => {
				mark()
				video.current?.pause()
			},
			seek: seconds => {
				if (!video.current) return
				mark()
				video.current.currentTime = seconds
			},
		}))

		const emit = () => {
			if (!video.current || fromSync()) return
			onLocalChange?.(!video.current.paused, video.current.currentTime)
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
				onLoadedMetadata={() => onError?.(null)}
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
	destroy: () => void
}

let apiPromise: Promise<void> | null = null
/** Loads YouTube's IFrame Player API once per page. */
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

/**
 * YouTube's own embedded player, through its IFrame API. YouTube has no seek event, so for the person in
 * control a jump in the clock larger than normal playback is reported as a seek.
 */
export const YouTubePlayer = forwardRef<
	PlayerHandle,
	PlayerEvents & {
		videoId: string
		/** Called once YouTube has the video loaded and the handle works, so the room can sync straight away. */
		onReady?: () => void
	}
>(function YouTubePlayer({ videoId, controls, onLocalChange, onError, onReady }, ref) {
	const host = useRef<HTMLDivElement>(null)
	const player = useRef<YTPlayer | null>(null)
	const applying = useRef(0)
	const [ready, setReady] = useState(false)
	const callbacks = useRef({ onLocalChange, onError, onReady })
	callbacks.current = { onLocalChange, onError, onReady }
	const mark = () => {
		applying.current = Date.now()
	}
	const fromSync = () => Date.now() - applying.current < 1200

	useEffect(() => {
		let cancelled = false
		// YouTube builds the player's methods (getPlayerState, playVideo…) only once it's ready, so the
		// instance is kept here and exposed through `player` from onReady on. Until then, every handle method
		// below sees no player and does nothing.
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
						callbacks.current.onReady?.()
					},
					onError: (e: { data: number }) =>
						callbacks.current.onError?.(YT_ERRORS[e.data] ?? 'YouTube couldn’t play this video.'),
					onStateChange: (e: { data: number }) => {
						// 1 playing, 2 paused.
						if ((e.data === 1 || e.data === 2) && !fromSync())
							callbacks.current.onLocalChange?.(e.data === 1, player.current?.getCurrentTime() ?? 0)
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
		// Rebuild only when the video or the control mode changes.
	}, [videoId, controls])

	// Seek detection for the person in control.
	useEffect(() => {
		if (!ready || !controls) return
		let lastTime = player.current?.getCurrentTime() ?? 0
		let lastAt = Date.now()
		const t = setInterval(() => {
			const p = player.current
			if (!p) return
			const now = Date.now()
			const time = p.getCurrentTime()
			const playing = p.getPlayerState() === 1
			const expected = lastTime + (playing ? (now - lastAt) / 1000 : 0)
			if (Math.abs(time - expected) > 2 && !fromSync()) callbacks.current.onLocalChange?.(playing, time)
			lastTime = time
			lastAt = now
		}, 1000)
		return () => clearInterval(t)
	}, [ready, controls])

	useImperativeHandle(ref, () => ({
		getTime: () => player.current?.getCurrentTime() ?? 0,
		isPaused: () => (player.current?.getPlayerState() ?? 2) !== 1,
		play: async () => {
			// Not ready yet isn't the browser blocking playback: the next sync after onReady starts it.
			if (!player.current) return true
			mark()
			player.current.playVideo()
			// YouTube reports a blocked autoplay by staying unstarted; give it a moment.
			await new Promise(r => setTimeout(r, 700))
			return player.current?.getPlayerState() === 1 || player.current?.getPlayerState() === 3
		},
		pause: () => {
			mark()
			player.current?.pauseVideo()
		},
		seek: seconds => {
			mark()
			player.current?.seekTo(seconds, true)
		},
	}))

	return <div ref={host} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full [&>div]:h-full [&>div]:w-full" />
})
