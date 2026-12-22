import { describe, expect, it } from 'vitest'
import { type AfkVote, VOTE_SECONDS, decide, deadlineOf, hasVoted, startBlockedBy } from './afk'

const vote = (over: Partial<AfkVote> = {}): AfkVote => ({
	startedBy: 'a',
	startedByName: 'Sam',
	startedAt: 1_000_000,
	seconds: VOTE_SECONDS,
	eligible: ['a', 'b', 'c', 'd'],
	yes: ['a'],
	no: [],
	status: 'open',
	result: null,
	resolvedAt: null,
	...over,
})
const during = 1_000_000 + 5_000
const after = 1_000_000 + VOTE_SECONDS * 1000

describe('AFK vote outcome', () => {
	it('waits while the answer could still change', () => {
		expect(decide(vote(), during)).toBeNull()
		expect(decide(vote({ no: ['b'] }), during)).toBeNull()
	})
	it('ends early once a majority is certain', () => {
		expect(decide(vote({ yes: ['a', 'b', 'c'] }), during)).toBe('pause')
		expect(decide(vote({ no: ['b', 'c', 'd'] }), during)).toBe('continue')
		// Two each with nobody left to vote: a tie keeps playing.
		expect(decide(vote({ yes: ['a', 'b'], no: ['c', 'd'] }), during)).toBe('continue')
	})
	it('counts only the people who voted when time runs out', () => {
		expect(decide(vote(), after)).toBe('pause') // 1 yes, 3 silent
		expect(decide(vote({ no: ['b'] }), after)).toBe('continue') // 1–1 tie
		expect(decide(vote({ yes: ['a', 'c'], no: ['b'] }), after)).toBe('pause')
	})
	it('settles a solo viewer straight away', () => {
		expect(decide(vote({ eligible: ['a'] }), during)).toBe('pause')
	})
	it('never contradicts itself: an early answer matches the answer at the deadline', () => {
		const cases = [vote({ yes: ['a', 'b', 'c'] }), vote({ no: ['b', 'c', 'd'] }), vote({ eligible: ['a'] })]
		for (const v of cases) expect(decide(v, during)).toBe(decide(v, after))
	})
})

describe('starting a vote', () => {
	const now = 2_000_000
	it('needs something playing', () => {
		expect(startBlockedBy(null, now, false, false)).toBe('nothing-playing')
		expect(startBlockedBy(null, now, true, false)).toBe('paused')
		expect(startBlockedBy(null, now, true, true)).toBeNull()
	})
	it('allows one vote at a time', () => {
		expect(startBlockedBy(vote({ startedAt: now - 5_000 }), now, true, true)).toBe('open')
	})
	it('lets an abandoned vote go stale', () => {
		const old = vote({ startedAt: now - 120_000 })
		expect(now > deadlineOf(old)).toBe(true)
		expect(startBlockedBy(old, now, true, true)).toBeNull()
	})
	it('keeps a result on screen briefly before the next vote', () => {
		expect(startBlockedBy(vote({ status: 'done', result: 'continue', resolvedAt: now - 3_000 }), now, true, true)).toBe(
			'cooldown',
		)
		expect(
			startBlockedBy(vote({ status: 'done', result: 'continue', resolvedAt: now - 11_000 }), now, true, true),
		).toBeNull()
	})
	it('knows who has voted', () => {
		expect(hasVoted(vote(), 'a')).toBe(true)
		expect(hasVoted(vote(), 'b')).toBe(false)
	})
})
