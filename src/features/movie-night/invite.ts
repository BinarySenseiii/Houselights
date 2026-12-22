import { phaseOf } from './logic'

export const INVITE_DAYS = 14
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
export const INVITE_CODE_PATTERN = /^[A-Za-z0-9]{24,40}$/

export const generateInviteCode = (
	length = 24,
	random: (bytes: Uint8Array) => Uint8Array = b => crypto.getRandomValues(b),
) => {
	let code = ''
	while (code.length < length) {
		const bytes = random(new Uint8Array(length * 2))
		for (let i = 0; i < bytes.length && code.length < length; i++) {
			if (bytes[i] < 248) code += ALPHABET[bytes[i] % 62]
		}
	}
	return code
}

export const isInviteCode = (value: unknown): value is string =>
	typeof value === 'string' && INVITE_CODE_PATTERN.test(value)

export const invitePath = (code: string) => `/join/${code}`
export const inviteUrl = (origin: string, code: string) => `${origin.replace(/\/$/, '')}${invitePath(code)}`

export interface InviteInfo {
	code: string
	nightId: string
	title: string
	hostName: string
	hostUid: string
	scheduledAt: number | null
	expiresAt: number
	revoked: boolean
}

export type InviteState = 'valid' | 'revoked' | 'expired' | 'ended'

export const inviteState = (invite: InviteInfo, now: number, currentCode?: string | null): InviteState => {
	if (invite.revoked || (currentCode !== undefined && currentCode !== invite.code)) return 'revoked'
	if (invite.scheduledAt !== null && phaseOf(new Date(invite.scheduledAt), new Date(now)) === 'past') return 'ended'
	if (now >= invite.expiresAt) return 'expired'
	return 'valid'
}

export const shareText = (invite: Pick<InviteInfo, 'title'>, url: string, when: string | null) =>
	`Join my movie night “${invite.title}” on Houselights${when ? ` (${when})` : ''}: ${url}`

export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
