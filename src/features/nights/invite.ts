import { phaseOf } from './logic'

/**
 * Shareable invite links: /nights/join/{code}. The code is random and long enough that it can't be guessed,
 * and only the night's current code works, so making a new link turns the old one off.
 * The same checks run in firestore.rules when someone joins.
 */

export const INVITE_DAYS = 14
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
export const INVITE_CODE_PATTERN = /^[A-Za-z0-9]{24,40}$/

/** 24 characters from a 62-letter alphabet: about 143 bits, from the browser's secure random source. */
export const generateInviteCode = (length = 24, random: (bytes: Uint8Array) => Uint8Array = b => crypto.getRandomValues(b)) => {
	// Bytes of 248 and up are skipped so each letter is equally likely.
	let code = ''
	while (code.length < length) {
		const bytes = random(new Uint8Array(length * 2))
		for (let i = 0; i < bytes.length && code.length < length; i++) {
			if (bytes[i] < 248) code += ALPHABET[bytes[i] % 62]
		}
	}
	return code
}

export const isInviteCode = (value: unknown): value is string => typeof value === 'string' && INVITE_CODE_PATTERN.test(value)

export const invitePath = (code: string) => `/nights/join/${code}`
export const inviteUrl = (origin: string, code: string) => `${origin.replace(/\/$/, '')}${invitePath(code)}`

export interface InviteInfo {
	code: string
	nightId: string
	title: string
	hostName: string
	hostUid: string
	/** Milliseconds, or null for a night without a date. */
	scheduledAt: number | null
	expiresAt: number
	revoked: boolean
}

export type InviteState = 'valid' | 'revoked' | 'expired' | 'ended'

/** Whether a link still lets people in. `currentCode` is the night's live code, when the caller can see it. */
export const inviteState = (invite: InviteInfo, now: number, currentCode?: string | null): InviteState => {
	if (invite.revoked || (currentCode !== undefined && currentCode !== invite.code)) return 'revoked'
	if (invite.scheduledAt !== null && phaseOf(new Date(invite.scheduledAt), new Date(now)) === 'past') return 'ended'
	if (now >= invite.expiresAt) return 'expired'
	return 'valid'
}

/** The message friends see alongside the link. */
export const shareText = (invite: Pick<InviteInfo, 'title'>, url: string, when: string | null) =>
	`Join my movie night “${invite.title}” on ReelRiot${when ? ` (${when})` : ''}: ${url}`

export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
