import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDLE, type PlaybackState, type WatchSource } from './playback'
import {
	ECHO_MS,
	HANDOVER_QUIET_MS,
	IN_FLIGHT_MS,
	REPORT_GAP_MS,
	createScreeningSync,
	type SyncPlayer,
} from './screening-sync'

const youtube: WatchSource = { kind: 'youtube', id: 'abc', title: 'Trailer', url: null, poster: '', duration: null }
const file: WatchSource = { kind: 'url', id: 'f1', title: 'Film', url: 'https://x/film.mp4', poster: '', duration: 600 }

const T0 = Date.parse('2026-12-21T20:00:00Z')

const fakePlayer = (start: { time?: number; paused?: boolean; allowPlay?: boolean; duration?: number } = {}) => {
	let time = start.time ?? 0
	let paused = start.paused ?? true
	const calls: string[] = []
	const player: SyncPlayer = {
		getTime: () => time,
		isPaused: () => paused,
		play: async () => {
			calls.push('play')
			if (start.allowPlay === false) return false
			paused = false
			return true
		},
		pause: () => {
			calls.push('pause')
			paused = true
		},
		seek: s => {
			calls.push(`seek ${s}`)
			time = s
		},
		getDuration: () => start.duration ?? 0,
	}
	return { player, calls }
}

const live = (over: Partial<PlaybackState>): PlaybackState => ({ ...IDLE, source: youtube, updatedAt: T0, ...over })

const setup = (control = true) => {
	const reports: [boolean, number][] = []
	const sync = createScreeningSync(() => Date.now())
	sync.configure({ report: (playing, position) => reports.push([playing, position]), canControl: control })
	return { sync, reports }
}

describe('screening sync', () => {
	beforeEach(() => vi.useFakeTimers({ now: T0 }))
	afterEach(() => vi.useRealTimers())

	it('starts a paused player and jumps it to where the room is', async () => {
		const { sync } = setup()
		const { player, calls } = fakePlayer({ time: 0 })
		vi.setSystemTime(T0 + 30_000)
		expect(await sync.follow(player, live({ playing: true, position: 10 }))).toBe('ok')
		expect(calls).toEqual(['seek 40', 'play'])
	})

	it('leaves a player alone when it is close enough', async () => {
		const { sync } = setup()
		const { player, calls } = fakePlayer({ time: 10.5, paused: false })
		expect(await sync.follow(player, live({ playing: true, position: 10 }))).toBe('ok')
		expect(calls).toEqual([])
	})

	it('holds video files closer to the room than YouTube', async () => {
		const { sync } = setup()
		const a = fakePlayer({ time: 11, paused: false })
		await sync.follow(a.player, live({ playing: true, position: 10, source: youtube }))
		const b = fakePlayer({ time: 11, paused: false })
		await sync.follow(b.player, live({ playing: true, position: 10, source: file }))
		expect(a.calls).toEqual([])
		expect(b.calls).toEqual(['seek 10'])
	})

	it('pauses on the exact frame the room paused on', async () => {
		const { sync } = setup()
		const { player, calls } = fakePlayer({ time: 42.6, paused: false })
		await sync.follow(player, live({ playing: false, position: 42 }))
		expect(calls).toEqual(['pause', 'seek 42'])
	})

	it('reports a blocked start, and joining from a click plays from the right place', async () => {
		const { sync } = setup()
		const blocked = fakePlayer({ allowPlay: false })
		expect(await sync.follow(blocked.player, live({ playing: true, position: 5 }))).toBe('blocked')
		const clicked = fakePlayer()
		vi.setSystemTime(T0 + 2000)
		expect(await sync.join(clicked.player, live({ playing: true, position: 5 }))).toBe('ok')
		expect(clicked.calls).toEqual(['seek 7', 'play'])
	})

	it('reports what the person in control does', () => {
		const { sync, reports } = setup()
		sync.local(true, 12)
		expect(reports).toEqual([[true, 12]])
	})

	it('ignores local changes from someone without control', () => {
		const { sync, reports } = setup(false)
		sync.local(true, 12)
		vi.advanceTimersByTime(1000)
		expect(reports).toEqual([])
	})

	it("doesn't echo back the player's own events after it was synced", async () => {
		const { sync, reports } = setup()
		const { player } = fakePlayer()
		await sync.follow(player, live({ playing: true, position: 30 }))
		sync.local(true, 30)
		expect(reports).toEqual([])
		vi.advanceTimersByTime(ECHO_MS)
		sync.local(false, 31)
		expect(reports).toEqual([[false, 31]])
	})

	it('merges a burst of changes into the last one', () => {
		const { sync, reports } = setup()
		sync.local(true, 1)
		sync.local(true, 50)
		sync.local(false, 60)
		expect(reports).toEqual([[true, 1]])
		vi.advanceTimersByTime(REPORT_GAP_MS)
		expect(reports).toEqual([
			[true, 1],
			[false, 60],
		])
	})

	it('drops a pending report once disposed', () => {
		const { sync, reports } = setup()
		sync.local(true, 1)
		sync.local(false, 2)
		sync.dispose()
		vi.advanceTimersByTime(REPORT_GAP_MS)
		expect(reports).toEqual([[true, 1]])
	})
	it('ignores a closing player, so leaving the room never pauses everyone', () => {
		const { sync, reports } = setup()
		sync.dispose()
		sync.local(false, 120)
		vi.advanceTimersByTime(REPORT_GAP_MS * 2)
		expect(reports).toEqual([])
	})

	it('does not undo the host’s own change while it is on its way to the room', async () => {
		const { sync, reports } = setup()
		const { player, calls } = fakePlayer({ time: 33, paused: false })
		vi.setSystemTime(T0 + 10_000)
		sync.local(true, 33)
		expect(reports).toEqual([[true, 33]])
		const before = live({ playing: false, position: 33, updatedAt: T0 })
		vi.advanceTimersByTime(2000)
		expect(await sync.follow(player, before)).toBe('ok')
		expect(calls).toEqual([])
		vi.advanceTimersByTime(IN_FLIGHT_MS)
		await sync.follow(player, before)
		expect(calls).toContain('pause')
	})

	it('lets the host act straight away when the page has only just loaded', () => {
		const { sync, reports } = setup(false)
		sync.configure({ report: (playing, position) => reports.push([playing, position]), canControl: true })
		sync.local(true, 5)
		expect(reports).toEqual([[true, 5]])
	})

	it('works again when the player is set up a second time, as React does in development', () => {
		const { sync, reports } = setup()
		sync.dispose()
		sync.attach()
		sync.local(true, 40)
		expect(reports).toEqual([[true, 40]])
	})

	it('sends nothing while the page is being closed or hidden away', () => {
		const { sync, reports } = setup()
		sync.leaving(true)
		sync.local(false, 120)
		vi.advanceTimersByTime(REPORT_GAP_MS * 2)
		expect(reports).toEqual([])
		sync.leaving(false)
		sync.local(true, 121)
		expect(reports).toEqual([[true, 121]])
	})

	it('drops a change that was waiting to be sent when the page starts closing', () => {
		const { sync, reports } = setup()
		sync.local(true, 10)
		sync.local(false, 11)
		sync.leaving(true)
		vi.advanceTimersByTime(REPORT_GAP_MS * 2)
		expect(reports).toEqual([[true, 10]])
	})

	it('stays quiet for a moment after someone becomes the host, so the handover causes no jump', async () => {
		const { sync, reports } = setup(false)
		const report = (playing: boolean, position: number) => reports.push([playing, position])
		await sync.follow(fakePlayer({ time: 50 }).player, live({ position: 50 }))
		vi.advanceTimersByTime(ECHO_MS)
		sync.local(false, 50)
		sync.configure({ report, canControl: true })
		sync.local(false, 50)
		vi.advanceTimersByTime(ECHO_MS + HANDOVER_QUIET_MS - 10)
		sync.local(true, 52)
		expect(reports).toEqual([])
		vi.advanceTimersByTime(20)
		sync.local(false, 53)
		expect(reports).toEqual([[false, 53]])
	})

	it('lets a finished video rest instead of restarting it from the top', async () => {
		const { sync } = setup(false)
		const { player, calls } = fakePlayer({ time: 600, paused: true, duration: 600 })
		vi.setSystemTime(T0 + 60_000)
		expect(await sync.follow(player, live({ source: file, playing: true, position: 590 }))).toBe('ok')
		expect(calls).toEqual([])
		const joined = fakePlayer({ time: 0, paused: true, duration: 600 })
		expect(await sync.join(joined.player, live({ source: file, playing: true, position: 590 }))).toBe('ok')
		expect(joined.calls).toEqual(['seek 650'])
	})
})
