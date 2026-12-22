import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDLE, type PlaybackState, type WatchSource } from './playback'
import { ECHO_MS, REPORT_GAP_MS, createScreeningSync, type SyncPlayer } from './screening-sync'

const youtube: WatchSource = { kind: 'youtube', id: 'abc', title: 'Trailer', url: null, poster: '', duration: null }
const file: WatchSource = { kind: 'url', id: 'f1', title: 'Film', url: 'https://x/film.mp4', poster: '', duration: 600 }

const T0 = Date.parse('2026-12-21T20:00:00Z')

const fakePlayer = (start: { time?: number; paused?: boolean; allowPlay?: boolean } = {}) => {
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
})
