import { type Timestamp } from 'firebase/firestore'

export interface Profile {
	uid: string
	displayName: string
	photoURL: string
	username: string | null
	createdAt: Timestamp | null
	updatedAt: Timestamp | null
}

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/
export const DISPLAY_NAME_MAX = 50

const RESERVED = new Set([
	'admin',
	'api',
	'discover',
	'houselights',
	'join',
	'me',
	'movies',
	'nights',
	'settings',
	'sign-in',
	'sign-up',
	'support',
])

export const normaliseUsername = (value: string) => value.trim().toLowerCase()

export const validateUsername = (value: string): string | null => {
	const name = normaliseUsername(value)
	if (name.length < 3) return 'Use at least 3 characters.'
	if (name.length > 20) return 'Use 20 characters or fewer.'
	if (!USERNAME_PATTERN.test(name)) return 'Use lowercase letters, numbers and underscores only.'
	if (RESERVED.has(name)) return 'That username is reserved.'
	return null
}

export const initialsOf = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map(part => part[0]?.toUpperCase())
		.join('') || '?'
