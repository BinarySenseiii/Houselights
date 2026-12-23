import { describe, expect, it } from 'vitest'
import {
	LUDO_LIVE_MS,
	OFFLINE_AFTER_MS,
	SCREENING_LIVE_MS,
	VOTE_MS,
	castVote,
	isLive,
	isOnline,
	nextStep,
	pickWinner,
	type HostElection,
	type Presence,
	type SessionView,
} from './host-election'

const NOW = 1_000_000_000
type Seen = 'on' | 'off'

const view = (over: Partial<Omit<SessionView, 'presence'>> & { seen?: Record<string, Seen> } = {}): SessionView => {
	const now = over.now ?? NOW
	const seen = over.seen ?? { host: 'off', ana: 'on', ben: 'on', cat: 'on' }
	const presence: Record<string, Presence> = Object.fromEntries(
		Object.entries(seen).map(([uid, s]) => [
			uid,
			{ at: s === 'on' ? now - 1000 : now - OFFLINE_AFTER_MS - 1, name: uid.toUpperCase(), photo: '' },
		]),
	)
	const { seen: _seen, ...rest } = over
	return {
		hostUid: 'host',
		hostName: 'Hosty',
		members: ['host', 'ana', 'ben', 'cat'],
		live: true,
		election: null,
		now,
		...rest,
		presence,
	}
}

const opened = (over: Parameters<typeof view>[0] = {}) => {
	const step = nextStep(view(over))
	if (step.kind !== 'open') throw new Error(`expected an election, got ${step.kind}`)
	return step.election
}

describe('when to hold a host election', () => {
	it('opens a 30-second vote among the people still online once the host has been gone 30 seconds', () => {
		const election = opened()
		expect(election).toMatchObject({
			status: 'open',
			round: 1,
			formerHost: 'host',
			formerHostName: 'Hosty',
			candidates: ['ana', 'ben', 'cat'],
			endsAt: NOW + VOTE_MS,
			votes: {},
		})
	})

	it('treats a short drop-out as a blip, not a disconnection', () => {
		expect(nextStep(view({ seen: { host: 'on', ana: 'on', ben: 'on' } })).kind).toBe('none')
	})

	it('counts someone as online until 30 seconds after their last heartbeat', () => {
		const seen = { a: { at: NOW - OFFLINE_AFTER_MS, name: 'A', photo: '' } }
		expect(isOnline(seen, 'a', NOW)).toBe(true)
		expect(isOnline(seen, 'a', NOW + 1)).toBe(false)
		expect(isOnline(seen, 'nobody', NOW)).toBe(false)
	})

	it('does nothing when nothing is live, so an offline host keeps their night', () => {
		expect(nextStep(view({ live: false })).kind).toBe('none')
	})

	it('leaves out members who are offline or never opened the night', () => {
		expect(opened({ seen: { host: 'off', ana: 'on', ben: 'off', cat: 'on' } }).candidates).toEqual(['ana', 'cat'])
	})

	it('promotes the only person left online straight away', () => {
		const step = nextStep(view({ seen: { host: 'off', ana: 'on', ben: 'off' } }))
		expect(step).toMatchObject({
			kind: 'close',
			newHost: 'ana',
			election: { status: 'done', outcome: 'only-one', winner: 'ana' },
		})
	})

	it('waits when nobody else is online', () => {
		expect(nextStep(view({ seen: { host: 'off' } })).kind).toBe('none')
	})

	it('never opens a second election while one is running', () => {
		const election = opened()
		expect(nextStep(view({ election, now: NOW + 5000 })).kind).toBe('none')
	})

	it('counts rounds so a new host who drops out gets a fresh election', () => {
		const first = opened()
		const done: HostElection = { ...first, status: 'done', winner: 'ana', resolvedAt: NOW }
		const second = opened({
			hostUid: 'ana',
			hostName: 'Ana',
			seen: { host: 'on', ana: 'off', ben: 'on', cat: 'on' },
			election: done,
		})
		expect(second).toMatchObject({ round: 2, formerHost: 'ana', candidates: ['host', 'ben', 'cat'] })
	})
})

describe('voting', () => {
	it('gives each online participant one vote for someone on the list', () => {
		const election = opened()
		const voted = castVote(election, 'ana', 'ben', NOW + 1000)
		expect(voted).toMatchObject({ ok: true, election: { votes: { ana: 'ben' } } })
		if (!voted.ok) return
		expect(castVote(voted.election, 'ana', 'cat', NOW + 2000)).toEqual({ ok: false, error: 'already-voted' })
		expect(castVote(voted.election, 'host', 'ben', NOW + 2000)).toEqual({ ok: false, error: 'not-voter' })
		expect(castVote(voted.election, 'ben', 'host', NOW + 2000)).toEqual({ ok: false, error: 'not-candidate' })
		expect(castVote(voted.election, 'ben', 'cat', NOW + VOTE_MS)).toEqual({ ok: false, error: 'closed' })
		expect(castVote(null, 'ben', 'cat', NOW)).toEqual({ ok: false, error: 'no-election' })
	})

	it('elects whoever has the most votes when time runs out', () => {
		const election = { ...opened(), votes: { ana: 'cat', ben: 'cat', cat: 'ben' } }
		const step = nextStep(view({ election, now: NOW + VOTE_MS }))
		expect(step).toMatchObject({
			kind: 'close',
			newHost: 'cat',
			election: { status: 'done', outcome: 'vote', winner: 'cat' },
		})
	})

	it('keeps waiting until time is up while votes are still to come', () => {
		const election = { ...opened(), votes: { ana: 'cat' } }
		expect(nextStep(view({ election, now: NOW + VOTE_MS - 1 })).kind).toBe('none')
	})

	it('finishes early once everyone online has voted', () => {
		const election = { ...opened(), votes: { ana: 'ben', ben: 'ben', cat: 'ana' } }
		expect(nextStep(view({ election, now: NOW + 3000 }))).toMatchObject({ kind: 'close', newHost: 'ben' })
	})

	it('breaks a tie the same way every time: whoever joined the night first', () => {
		const election = { ...opened(), votes: { ana: 'cat', cat: 'ben' } }
		const step = nextStep(view({ election, now: NOW + VOTE_MS }))
		expect(step).toMatchObject({ kind: 'close', newHost: 'ben' })
		expect(pickWinner({ candidates: ['z', 'y'], votes: {} }, ['z', 'y'], ['host', 'y', 'z'])).toBe('y')
		expect(pickWinner({ candidates: ['z', 'y'], votes: {} }, ['z', 'y'], ['host'])).toBe('y')
	})

	it('picks the first to have joined when nobody votes', () => {
		const step = nextStep(view({ election: opened(), now: NOW + VOTE_MS }))
		expect(step).toMatchObject({ kind: 'close', newHost: 'ana' })
	})

	it('skips a winner who went offline during the vote', () => {
		const election = { ...opened(), votes: { ana: 'cat', ben: 'cat' } }
		const step = nextStep(
			view({ election, now: NOW + VOTE_MS, seen: { host: 'off', ana: 'on', ben: 'on', cat: 'off' } }),
		)
		expect(step).toMatchObject({ kind: 'close', newHost: 'ana' })
	})

	it('promotes the last person standing if everyone else drops out mid-vote', () => {
		const election = opened()
		const step = nextStep(view({ election, now: NOW + 5000, seen: { host: 'off', ana: 'on', ben: 'off', cat: 'off' } }))
		expect(step).toMatchObject({ kind: 'close', newHost: 'ana' })
	})

	it('ends without a host change if everyone has gone', () => {
		const election = opened()
		const step = nextStep(view({ election, now: NOW + VOTE_MS, seen: { host: 'off' } }))
		expect(step).toMatchObject({ kind: 'close', newHost: null, election: { status: 'cancelled', outcome: 'nobody' } })
	})
})

describe('the original host coming back', () => {
	it('cancels the vote and keeps them as host, so there are never two hosts', () => {
		const election = { ...opened(), votes: { ana: 'ben' } }
		const step = nextStep(view({ election, now: NOW + 10_000, seen: { host: 'on', ana: 'on', ben: 'on', cat: 'on' } }))
		expect(step).toMatchObject({
			kind: 'close',
			newHost: null,
			election: { status: 'cancelled', outcome: 'host-back' },
		})
	})

	it('closes a stale vote if the host changed some other way', () => {
		const step = nextStep(view({ election: opened(), hostUid: 'ana', now: NOW + 1000 }))
		expect(step).toMatchObject({ kind: 'close', newHost: null, election: { outcome: 'host-changed' } })
	})
})

describe('what counts as live', () => {
	it('is a screening with something showing, or a Ludo game in play', () => {
		expect(isLive({ screening: { hasSource: true, updatedAt: NOW - 1000 }, ludo: null }, NOW)).toBe(true)
		expect(isLive({ screening: { hasSource: false, updatedAt: NOW }, ludo: null }, NOW)).toBe(false)
		expect(isLive({ screening: null, ludo: { playing: true, updatedAt: NOW - 1000 } }, NOW)).toBe(true)
		expect(isLive({ screening: null, ludo: { playing: false, updatedAt: NOW } }, NOW)).toBe(false)
	})

	it('ignores a screening or game left over from long ago', () => {
		expect(isLive({ screening: { hasSource: true, updatedAt: NOW - SCREENING_LIVE_MS - 1 }, ludo: null }, NOW)).toBe(
			false,
		)
		expect(isLive({ screening: null, ludo: { playing: true, updatedAt: NOW - LUDO_LIVE_MS - 1 } }, NOW)).toBe(false)
	})
})
