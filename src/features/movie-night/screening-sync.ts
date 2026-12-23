import { DRIFT_LIMIT, expectedPosition, needsSeek, type PlaybackState, type SourceKind } from './playback'

export interface SyncPlayer {
	getTime: () => number
	isPaused: () => boolean
	play: () => Promise<boolean>
	pause: () => void
	seek: (seconds: number) => void
	getDuration?: () => number
}

export type FollowResult = 'ok' | 'blocked'

export interface ScreeningSync {
	follow: (player: SyncPlayer, state: PlaybackState) => Promise<FollowResult>
	join: (player: SyncPlayer, state: PlaybackState) => Promise<FollowResult>
	local: (playing: boolean, position: number) => void
	configure: (options: { report: Report; canControl: boolean }) => void
	leaving: (away: boolean) => void
	attach: () => void
	dispose: () => void
}

type Report = (playing: boolean, position: number) => void

const PLAYING_LIMIT: Record<SourceKind, number> = { url: 0.8, youtube: DRIFT_LIMIT, external: DRIFT_LIMIT }
const PAUSED_LIMIT = 0.25
export const ECHO_MS = 1200
export const REPORT_GAP_MS = 300
export const HANDOVER_QUIET_MS = 2500
export const IN_FLIGHT_MS = 4000
const END_MARGIN_S = 0.5

const atEnd = (player: SyncPlayer, target: number) => {
	const duration = player.getDuration?.() ?? 0
	return duration > 0 && target >= duration - END_MARGIN_S
}

export function createScreeningSync(serverNow: () => number): ScreeningSync {
	let report: Report = () => undefined
	let canControl = false
	let away = false
	let disposed = false
	let following = false
	let appliedAt = Number.NEGATIVE_INFINITY
	let reportedAt = Number.NEGATIVE_INFINITY
	let reportedServerAt = Number.NEGATIVE_INFINITY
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
		reportedServerAt = serverNow()
		report(pending.playing, Math.max(0, pending.position))
		pending = null
	}

	return {
		async follow(player, state) {
			following = true
			if (Date.now() - reportedAt < IN_FLIGHT_MS && state.updatedAt < reportedServerAt) return 'ok'
			const target = expectedPosition(state, serverNow())
			if (state.playing) {
				if (atEnd(player, target)) return 'ok'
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
			following = true
			applied()
			const target = expectedPosition(state, serverNow())
			player.seek(target)
			return state.playing && !atEnd(player, target) ? start(player) : 'ok'
		},

		local(playing, position) {
			if (disposed || away || !canControl || Date.now() - appliedAt < ECHO_MS) return
			pending = { playing, position }
			const wait = REPORT_GAP_MS - (Date.now() - reportedAt)
			if (wait <= 0) flush()
			else if (!timer) timer = setTimeout(flush, wait)
		},

		configure(options) {
			if (following && options.canControl && !canControl)
				appliedAt = Math.max(appliedAt, Date.now() + HANDOVER_QUIET_MS)
			report = options.report
			canControl = options.canControl
		},

		leaving(value) {
			away = value
			if (!value) return
			if (timer) clearTimeout(timer)
			timer = null
			pending = null
		},

		attach() {
			disposed = false
		},

		dispose() {
			disposed = true
			if (timer) clearTimeout(timer)
			timer = null
			pending = null
		},
	}
}
