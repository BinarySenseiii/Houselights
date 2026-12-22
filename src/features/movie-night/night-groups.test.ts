import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { groupNights } from './night-groups'
import { type Night } from './night-repository'

const night = (id: string, at: string | null, updated = 0): Night => ({
	id,
	hostUid: 'h',
	hostName: 'Host',
	title: id,
	description: '',
	scheduledAt: at ? Timestamp.fromDate(new Date(at)) : null,
	members: ['h'],
	invited: [],
	picked: null,
	inviteCode: null,
	createdAt: null,
	updatedAt: Timestamp.fromMillis(updated),
})

describe('groupNights', () => {
	it('splits and orders nights for the dashboard', () => {
		const now = new Date('2026-12-20T12:00:00Z')
		const groups = groupNights(
			[
				night('later', '2026-12-30T20:00:00Z'),
				night('soon', '2026-12-21T20:00:00Z'),
				night('undated-old', null, 1),
				night('undated-new', null, 2),
				night('last-week', '2026-12-13T20:00:00Z'),
				night('earlier', '2026-12-01T20:00:00Z'),
				// Started two hours ago: still on.
				night('tonight', '2026-12-20T10:00:00Z'),
			],
			now,
		)
		expect(groups.upcoming.map(n => n.id)).toEqual(['tonight', 'soon', 'later'])
		expect(groups.planning.map(n => n.id)).toEqual(['undated-new', 'undated-old'])
		expect(groups.past.map(n => n.id)).toEqual(['last-week', 'earlier'])
	})
})
