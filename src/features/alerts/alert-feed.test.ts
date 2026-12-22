import { describe, expect, it } from 'vitest'
import { type AfkVote } from '@/features/movie-night/afk'
import { createAlertFeed, nightsToWatch, type FeedMessage, type FeedNotification } from './alert-feed'

const NOW = Date.parse('2026-12-21T20:00:00Z')
const feed = () => createAlertFeed('me', () => NOW)

const invite: FeedNotification = {
	id: 'n1',
	type: 'night_invite',
	actorName: 'Sam',
	actorPhoto: 'sam.jpg',
	subject: 'Friday frights',
	href: '/nights/x',
	createdAt: NOW - 1000,
}

const message = (over: Partial<FeedMessage> = {}): FeedMessage => ({
	id: 'm1',
	uid: 'sam',
	name: 'Sam',
	body: 'Popcorn ready?',
	createdAt: NOW - 1000,
	...over,
})

const vote = (over: Partial<AfkVote> = {}): AfkVote => ({
	startedBy: 'sam',
	startedByName: 'Sam',
	startedAt: NOW - 5000,
	seconds: 30,
	eligible: ['sam', 'me'],
	yes: ['sam'],
	no: [],
	status: 'open',
	result: null,
	resolvedAt: null,
	...over,
})

describe('alert feed', () => {
	it('treats what was already there when listening started as old news', () => {
		const source = feed().notifications()
		expect(source.snapshot([invite])).toEqual([])
		expect(source.snapshot([{ ...invite, id: 'n2' }])).toHaveLength(1)
	})

	it('announces new movie-night notifications only, and only fresh ones', () => {
		const source = feed().notifications()
		source.snapshot([])
		const alerts = source.snapshot([
			invite,
			{ ...invite, id: 'old', createdAt: NOW - 10 * 60_000 },
			{ ...invite, id: 'like', type: 'review_like' },
		])
		expect(alerts).toEqual([
			{
				id: 'n:n1',
				kind: 'notification',
				title: 'Sam',
				body: expect.stringContaining('Friday frights'),
				href: '/nights/x',
				icon: 'sam.jpg',
			},
		])
	})

	it("announces other people's chat messages in a night, never your own", () => {
		const source = feed().chat({ id: 'n9', title: 'Friday frights' })
		source.snapshot([message({ id: 'earlier' })])
		const alerts = source.snapshot([message(), message({ id: 'mine', uid: 'me' })])
		expect(alerts).toHaveLength(1)
		expect(alerts[0]).toMatchObject({ id: 'm:n9:m1', kind: 'chat', href: '/nights/n9', body: 'Popcorn ready?' })
	})

	it('describes a sticker instead of showing nothing', () => {
		const source = feed().chat({ id: 'n9', title: 'Friday frights' })
		source.snapshot([])
		expect(source.snapshot([message({ kind: 'sticker', body: '' })])[0].body).toBe('Sent a sticker')
	})

	it('asks you to vote on an AFK vote you can still answer', () => {
		expect(feed().afk('n9', vote(), NOW)).toMatchObject({
			id: `afk:n9:sam:${NOW - 5000}`,
			kind: 'afk',
			href: '/nights/n9/screening',
		})
	})

	it('stays quiet about AFK votes you started, answered, missed or that ended', () => {
		const f = feed()
		expect(f.afk('n9', vote({ startedBy: 'me' }), NOW)).toBeNull()
		expect(f.afk('n9', vote({ no: ['me'] }), NOW)).toBeNull()
		expect(f.afk('n9', vote({ eligible: ['sam'] }), NOW)).toBeNull()
		expect(f.afk('n9', vote({ status: 'done' }), NOW)).toBeNull()
		expect(f.afk('n9', vote(), NOW + 60_000)).toBeNull()
		expect(f.afk('n9', null, NOW)).toBeNull()
	})

	it("watches the most recently active nights, skipping ones the server hasn't confirmed", () => {
		const at = (ms: number) => ({ toMillis: () => ms })
		const nights = [
			{ id: 'a', title: 'A', createdAt: at(1), updatedAt: at(10) },
			{ id: 'b', title: 'B', createdAt: null, updatedAt: at(99) },
			{ id: 'c', title: 'C', createdAt: at(1), updatedAt: at(30) },
			{ id: 'd', title: 'D', createdAt: at(1), updatedAt: at(20) },
		]
		expect(nightsToWatch(nights, 2)).toEqual([
			{ id: 'c', title: 'C' },
			{ id: 'd', title: 'D' },
		])
	})
})
