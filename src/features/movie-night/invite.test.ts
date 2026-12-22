import { describe, expect, it } from 'vitest'
import {
	type InviteInfo,
	generateInviteCode,
	inviteState,
	inviteUrl,
	isInviteCode,
	shareText,
	whatsappHref,
} from './invite'

const day = 86_400_000
const now = Date.UTC(2026, 11, 22, 12)
const invite = (over: Partial<InviteInfo> = {}): InviteInfo => ({
	code: 'a'.repeat(24),
	nightId: 'n1',
	title: 'Friday horror',
	hostName: 'Sam',
	hostUid: 'h',
	scheduledAt: null,
	expiresAt: now + 3 * day,
	revoked: false,
	...over,
})

describe('invite codes', () => {
	it('makes long, link-safe, different codes', () => {
		const a = generateInviteCode()
		const b = generateInviteCode()
		expect(a).toMatch(/^[A-Za-z0-9]{24}$/)
		expect(a).not.toBe(b)
		expect(isInviteCode(a)).toBe(true)
	})
	it('skips biased bytes', () => {
		// 248–255 would favour the first letters, so they are dropped.
		let calls = 0
		const code = generateInviteCode(4, b => {
			calls++
			return b.fill(calls === 1 ? 250 : 0)
		})
		expect(code).toBe('AAAA')
		expect(calls).toBe(2)
	})
	it('rejects anything that is not a code', () => {
		expect(isInviteCode('short')).toBe(false)
		expect(isInviteCode('a'.repeat(24) + '/x')).toBe(false)
		expect(isInviteCode(undefined)).toBe(false)
	})
	it('builds the link', () => {
		expect(inviteUrl('https://houselights.app/', 'abc')).toBe('https://houselights.app/join/abc')
	})
})

describe('invite state', () => {
	it('is valid before it expires', () => {
		expect(inviteState(invite(), now)).toBe('valid')
		expect(inviteState(invite(), now, 'a'.repeat(24))).toBe('valid')
	})
	it('expires', () => {
		expect(inviteState(invite({ expiresAt: now - 1 }), now)).toBe('expired')
	})
	it('stops working when turned off or replaced', () => {
		expect(inviteState(invite({ revoked: true }), now)).toBe('revoked')
		expect(inviteState(invite(), now, 'b'.repeat(24))).toBe('revoked')
		expect(inviteState(invite(), now, null)).toBe('revoked')
	})
	it('ends four hours after the night starts', () => {
		expect(inviteState(invite({ scheduledAt: now - 3 * 3_600_000 }), now)).toBe('valid')
		expect(inviteState(invite({ scheduledAt: now - 5 * 3_600_000 }), now)).toBe('ended')
	})
})

describe('sharing', () => {
	it('writes a message with the link', () => {
		const text = shareText({ title: 'Friday horror' }, 'https://x/join/abc', 'Fri 8 PM')
		expect(text).toBe('Join my movie night “Friday horror” on Houselights (Fri 8 PM): https://x/join/abc')
		expect(whatsappHref(text)).toBe(`https://wa.me/?text=${encodeURIComponent(text)}`)
	})
})
