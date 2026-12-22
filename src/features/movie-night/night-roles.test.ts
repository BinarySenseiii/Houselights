import { describe, expect, it } from 'vitest'
import {
	afkVoters,
	can,
	canControlPlayback,
	canRemove,
	countedVotes,
	inviteProblem,
	roleIn,
	type NightAction,
	type NightRole,
} from './night-roles'

const night = { hostUid: 'h', members: ['h', 'g'], invited: ['i'] }

describe('night roles', () => {
	it('names everyone by their place in the night', () => {
		expect(roleIn(night, 'h')).toBe('host')
		expect(roleIn(night, 'g')).toBe('guest')
		expect(roleIn(night, 'i')).toBe('invited')
		expect(roleIn(night, 'x')).toBe('outsider')
		expect(roleIn(night, null)).toBe('outsider')
	})

	const table: [NightAction, NightRole[]][] = [
		['see', ['host', 'guest', 'invited']],
		['edit', ['host']],
		['delete', ['host']],
		['leave', ['guest']],
		['suggest', ['host', 'guest']],
		['vote', ['host', 'guest']],
		['chat', ['host', 'guest']],
		['settle-pick', ['host']],
		['manage-guests', ['host']],
		['manage-invite-link', ['host']],
		['start-screening', ['host']],
		['watch', ['host', 'guest']],
	]
	const roles: NightRole[] = ['host', 'guest', 'invited', 'outsider']

	it.each(table)('%s is allowed for %j only', (action, allowed) => {
		for (const role of roles) expect(can(role, action)).toBe(allowed.includes(role))
	})

	it('lets guests control playback only when the host hands over the remote', () => {
		expect(canControlPlayback('host', false)).toBe(true)
		expect(canControlPlayback('guest', false)).toBe(false)
		expect(canControlPlayback('guest', true)).toBe(true)
		expect(canControlPlayback('invited', true)).toBe(false)
	})

	it('lets people remove what they added, and the host remove anything', () => {
		expect(canRemove('guest', { addedBy: 'g' }, 'g')).toBe(true)
		expect(canRemove('guest', { addedBy: 'h' }, 'g')).toBe(false)
		expect(canRemove('host', { uid: 'g' }, 'h')).toBe(true)
		expect(canRemove('outsider', { uid: 'x' }, 'x')).toBe(false)
	})

	it('only counts votes and AFK voters from people still in the night', () => {
		expect(countedVotes(night, [{ uid: 'g' }, { uid: 'left' }, { uid: 'i' }])).toEqual([{ uid: 'g' }])
		expect(afkVoters(night, [{ uid: 'h' }, { uid: 'i' }, { uid: 'x' }])).toEqual(['h'])
	})

	it('explains why someone can’t be invited', () => {
		expect(inviteProblem(night, 'g', 'h')).toBe('They’re already in.')
		expect(inviteProblem(night, 'h', 'h')).toBe('You’re already in this movie night.')
		expect(inviteProblem(night, 'i', 'h')).toBe('They’ve already been invited.')
		expect(inviteProblem(night, 'new', 'h')).toBeNull()
		const full = { ...night, members: Array.from({ length: 20 }, (_, n) => `m${n}`) }
		expect(inviteProblem(full, 'new', 'h')).toMatch(/up to 20/)
	})
})
