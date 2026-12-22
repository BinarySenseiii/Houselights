/**
 * Shared playback for a movie night's screening room. The host's player is the source of truth: it writes
 * where it is and whether it's playing, and every other player works out where it should be from that and
 * corrects itself when it drifts too far. Nothing streams through Houselights; each viewer's browser loads the
 * video from its own source.
 */

export type SourceKind = 'url' | 'youtube' | 'external'

export interface WatchSource {
	kind: SourceKind
	/** Short hash of a custom video's address, YouTube video id, or TMDB id for a film watched on a streaming service. */
	id: string
	title: string
	/** The video file's address, for custom video URLs. */
	url: string | null
	poster: string
	/** Seconds, when known. */
	duration: number | null
}

export interface PlaybackState {
	source: WatchSource | null
	playing: boolean
	/** Seconds into the video at `updatedAt`. */
	position: number
	/** Milliseconds since the epoch, from the writer's clock corrected to server time. */
	updatedAt: number
	/** For "Start together": when everyone should press play, in server-time milliseconds. */
	startsAt: number | null
	/** Whether members other than the host may play, pause and seek. */
	everyoneControls: boolean
}

export const IDLE: PlaybackState = {
	source: null,
	playing: false,
	position: 0,
	updatedAt: 0,
	startsAt: null,
	everyoneControls: false,
}

/** Where the video should be now, in seconds. */
export const expectedPosition = (state: Pick<PlaybackState, 'playing' | 'position' | 'updatedAt'>, now: number) =>
	Math.max(0, state.playing ? state.position + (now - state.updatedAt) / 1000 : state.position)

/** More than this many seconds apart and a follower jumps to the host's position. */
export const DRIFT_LIMIT = 1.5

export const needsSeek = (current: number, target: number, limit = DRIFT_LIMIT) => Math.abs(current - target) > limit

/** "1:02:05" or "12:05". */
export const formatClock = (seconds: number) => {
	const s = Math.max(0, Math.floor(seconds))
	const h = Math.floor(s / 3600)
	const m = Math.floor((s % 3600) / 60)
	const sec = String(s % 60).padStart(2, '0')
	return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** A YouTube video id from a watch, share, embed or shorts link, or a bare id. */
export const parseYouTubeId = (input: string): string | null => {
	const value = input.trim()
	if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value
	try {
		const url = new URL(value)
		const host = url.hostname.replace(/^www\.|^m\./, '')
		if (host === 'youtu.be') return /^[A-Za-z0-9_-]{11}/.exec(url.pathname.slice(1))?.[0] ?? null
		if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
			const v = url.searchParams.get('v')
			if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v
			const m = /^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/.exec(url.pathname)
			return m?.[1] ?? null
		}
	} catch {
		return null
	}
	return null
}

/** Formats browsers play in a plain <video> element. */
const PLAYABLE = ['mp4', 'm4v', 'webm', 'ogv', 'ogg', 'mov']
const STREAMING = ['m3u8', 'mpd']
const UNPLAYABLE = ['mkv', 'avi', 'wmv', 'flv', 'mpg', 'mpeg', '3gp', 'ts']

export type VideoUrlCheck = { ok: true; url: string; title: string } | { ok: false; error: string }

/** A short, stable id for a video address, used to tell sources apart. */
export const hashUrl = (url: string) => {
	let h = 5381
	for (let i = 0; i < url.length; i++) h = ((h << 5) + h + url.charCodeAt(i)) >>> 0
	return h.toString(36)
}

/** "My Holiday Film" from ".../my-holiday_film.mp4". */
const titleFromPath = (pathname: string) => {
	const last = decodeURIComponent(pathname.split('/').filter(Boolean).pop() ?? '')
	const name = last
		.replace(/\.[a-z0-9]{2,4}$/i, '')
		.replace(/[-_.+]+/g, ' ')
		.trim()
	return (name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Custom video').slice(0, 120)
}

/**
 * Checks a pasted video address before it is previewed: it must be an https link to a file a browser can play
 * (MP4, WebM and the like), such as a Cloudinary, S3 or Bunny file link. Whether the file really plays is
 * settled by the preview, which loads it in the browser.
 */
export const checkVideoUrl = (input: string): VideoUrlCheck => {
	const value = input.trim()
	if (!value) return { ok: false, error: 'Paste the address of a video file.' }
	let url: URL
	try {
		url = new URL(value)
	} catch {
		return { ok: false, error: 'That isn’t a web address. Paste a link that starts with https://' }
	}
	if (url.protocol !== 'https:') return { ok: false, error: 'Use a secure link that starts with https://' }
	if (value.length > 2000) return { ok: false, error: 'That link is too long.' }
	const host = url.hostname.replace(/^www\./, '')
	if (/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(host))
		return { ok: false, error: 'That’s a YouTube link. Use the YouTube tab for it.' }
	if (/(^|\.)(vimeo\.com|netflix\.com|primevideo\.com|disneyplus\.com|drive\.google\.com)$/.test(host))
		return { ok: false, error: 'That’s a page, not a video file. Paste a direct link to an MP4 or WebM file.' }

	// Dropbox share links open a page; raw=1 gives the file itself.
	if (host === 'dropbox.com' || host.endsWith('.dropbox.com')) {
		url.searchParams.delete('dl')
		url.searchParams.set('raw', '1')
	}

	const ext = /\.([a-z0-9]{2,4})$/i.exec(url.pathname)?.[1]?.toLowerCase()
	if (ext && STREAMING.includes(ext))
		return { ok: false, error: 'Streaming playlists (HLS or DASH) aren’t supported. Use a direct MP4 or WebM file.' }
	if (ext && UNPLAYABLE.includes(ext))
		return { ok: false, error: `Browsers can’t play .${ext} files. Convert it to MP4 (H.264) or WebM first.` }
	if (ext && !PLAYABLE.includes(ext) && /^(html?|php|aspx?|jpe?g|png|gif|webp|pdf)$/.test(ext))
		return { ok: false, error: 'That link isn’t a video file. Paste a direct link to an MP4 or WebM file.' }

	return { ok: true, url: url.toString(), title: titleFromPath(url.pathname) }
}
