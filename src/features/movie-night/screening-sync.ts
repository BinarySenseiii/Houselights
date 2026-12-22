import { DRIFT_LIMIT, expectedPosition, needsSeek, type PlaybackState, type SourceKind } from './playback'

export interface SyncPlayer {
	getTime: () => number
	isPaused: () => boolean
	play: () => Promise<boolean>
	pause: () => void
	seek: (seconds: number) => void
}

export type FollowResult = 'ok' | 'blocked'

export interface ScreeningSync {
	follow: (player: SyncPlayer, state: PlaybackState) => Promise<FollowResult>
	join: (player: SyncPlayer, state: PlaybackState) => Promise<FollowResult>
	local: (playing: boolean, position: number) => void
	configure: (options: { report: Report; canControl: boolean }) => void
	dispose: () => void
}

type Report = (playing: boolean, position: number) => void

const PLAYING_LIMIT: Record<SourceKind, number> = { url: 0.8, youtube: DRIFT_LIMIT, external: DRIFT_LIMIT }
const PAUSED_LIMIT = 0.25
export const ECHO_MS = 1200
export const REPORT_GAP_MS = 300

export function createScreeningSync(serverNow: () => number): ScreeningSync {
	let report: Report = () => undefined
	let canControl = false
	let appliedAt = Number.NEGATIVE_INFINITY
	let reportedAt = Number.NEGATIVE_INFINITY
	let pending: { playing: boolean; position: number } | null = null
	let timer: ReturnType<typeof setTimeout> | null = null

	const applied = () => {
		appliedAt = Date.now()
	}

	const start = async (player: SyncPlayer): Promise<FollowResult> => {
		applied()
		return (await player.play()) ? 'ok' : 'blocked'
	}

	const flush = () => {
		timer = null
		if (!pending) return
		reportedAt = Date.now()
		report(pending.playing, Math.max(0, pending.position))
		pending = null
	}

	return {
		async follow(player, state) {
			const target = expectedPosition(state, serverNow())
			if (state.playing) {
				if (needsSeek(player.getTime(), target, PLAYING_LIMIT[state.source?.kind ?? 'youtube'])) {
					applied()
					player.seek(target)
				}
				return player.isPaused() ? start(player) : 'ok'
			}
			if (!player.isPaused()) {
				applied()
				player.pause()
			}
			if (needsSeek(player.getTime(), target, PAUSED_LIMIT)) {
				applied()
				player.seek(target)
			}
			return 'ok'
		},

		async join(player, state) {
			applied()
			player.seek(expectedPosition(state, serverNow()))
			return state.playing ? start(player) : 'ok'
		},

		local(playing, position) {
			if (!canControl || Date.now() - appliedAt < ECHO_MS) return
			pending = { playing, position }
			const wait = REPORT_GAP_MS - (Date.now() - reportedAt)
			if (wait <= 0) flush()
			else if (!timer) timer = setTimeout(flush, wait)
		},

		configure(options) {
			report = options.report
			canControl = options.canControl
		},

		dispose() {
			if (timer) clearTimeout(timer)
			timer = null
			pending = null
		},
	}
}
