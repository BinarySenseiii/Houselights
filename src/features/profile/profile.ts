import { type Timestamp } from 'firebase/firestore'

/** profiles/{uid}: everything another visitor may see about a user. Email lives in users/{uid}. */
export interface Profile {
	uid: string
	displayName: string
	photoURL: string
	username: string | null
	bio: string
	favoriteGenres: string[]
	isPrivate: boolean
	createdAt: Timestamp | null
	updatedAt: Timestamp | null
}

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/
export const BIO_MAX = 160
export const DISPLAY_NAME_MAX = 50
export const FAVORITE_GENRES_MAX = 6

const RESERVED = new Set([
	'admin',
	'api',
	'browse',
	'dashboard',
	'library',
	'login',
	'me',
	'movie',
	'movies',
	'houselights',
	'join',
	'nights',
	'reelriot',
	'sign-in',
	'sign-up',
	'settings',
	'support',
	'title',
	'u',
])

export const normaliseUsername = (value: string) => value.trim().toLowerCase()

/** Returns an error message, or null when the username can be claimed. */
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
