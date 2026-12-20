import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import { doc, getDoc, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { Profile, normaliseUsername, validateUsername } from './types'

export const profileDoc = (uid: string) => doc(db, 'profiles', uid)
export const accountDoc = (uid: string) => doc(db, 'users', uid)
export const usernameDoc = (name: string) => doc(db, 'usernames', name)

/** Creates users/{uid} and profiles/{uid} on first sign-in. Safe to call on every sign-in. */
export const ensureAccount = async (user: User) => {
	const existing = await getDoc(profileDoc(user.uid))
	if (existing.exists()) return
	const batch = writeBatch(db)
	batch.set(accountDoc(user.uid), {
		email: user.email ?? '',
		createdAt: serverTimestamp(),
	})
	batch.set(profileDoc(user.uid), {
		uid: user.uid,
		displayName: (user.displayName ?? 'Movie fan').slice(0, 50),
		photoURL: user.photoURL ?? '',
		username: null,
		bio: '',
		favoriteGenres: [],
		isPrivate: false,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp(),
	})
	await batch.commit()
}

export type ProfileEdits = Pick<Profile, 'displayName' | 'bio' | 'favoriteGenres' | 'isPrivate'>

export const saveProfile = (uid: string, edits: ProfileEdits) =>
	updateDoc(profileDoc(uid), { ...edits, updatedAt: serverTimestamp() })

export class UsernameTakenError extends Error {
	constructor() {
		super('That username is already taken.')
	}
}

/**
 * Claims a username atomically: usernames/{name} points at the uid, and the profile is updated in the
 * same transaction. The old name is released. Security rules check both halves agree.
 */
export const claimUsername = async (uid: string, current: string | null, wanted: string) => {
	const name = normaliseUsername(wanted)
	const problem = validateUsername(name)
	if (problem) throw new Error(problem)
	if (name === current) return name

	await runTransaction(db, async tx => {
		const taken = await tx.get(usernameDoc(name))
		if (taken.exists() && taken.data().uid !== uid) throw new UsernameTakenError()
		tx.set(usernameDoc(name), { uid, createdAt: serverTimestamp() })
		if (current) tx.delete(usernameDoc(current))
		tx.update(profileDoc(uid), { username: name, updatedAt: serverTimestamp() })
	})
	return name
}

export const resolveUsername = async (name: string): Promise<string | null> => {
	const snap = await getDoc(usernameDoc(normaliseUsername(name)))
	return snap.exists() ? (snap.data().uid as string) : null
}
