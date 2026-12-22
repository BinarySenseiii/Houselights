import { db } from '@/lib/firebase'
import { type User } from 'firebase/auth'
import { doc, getDoc, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { DISPLAY_NAME_MAX, normaliseUsername, validateUsername, type Profile } from './profile'

export const profileDoc = (uid: string) => doc(db, 'profiles', uid)
export const accountDoc = (uid: string) => doc(db, 'users', uid)
export const usernameDoc = (name: string) => doc(db, 'usernames', name)

/**
 * Creates users/{uid} (private: email, notification switches) and profiles/{uid} (public: name, photo,
 * username) on first sign-in. Safe to call on every sign-in. `displayName` wins over the auth profile's,
 * for email sign-ups whose name isn't on the auth user yet.
 */
export const ensureAccount = async (user: User, displayName?: string) => {
	const existing = await getDoc(profileDoc(user.uid))
	if (existing.exists()) return
	const batch = writeBatch(db)
	batch.set(accountDoc(user.uid), { email: user.email ?? '', createdAt: serverTimestamp() })
	batch.set(profileDoc(user.uid), {
		uid: user.uid,
		displayName: (displayName || user.displayName || 'Movie fan').trim().slice(0, DISPLAY_NAME_MAX),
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

export const saveDisplayName = (uid: string, displayName: string) =>
	updateDoc(profileDoc(uid), {
		displayName: displayName.trim().slice(0, DISPLAY_NAME_MAX),
		updatedAt: serverTimestamp(),
	})

export class UsernameTakenError extends Error {
	constructor() {
		super('That username is already taken.')
	}
}

/** Whether a username is free (or already yours). Validation is the caller's job. */
export const isUsernameAvailable = async (wanted: string, uid?: string) => {
	const snap = await getDoc(usernameDoc(normaliseUsername(wanted)))
	return !snap.exists() || snap.data().uid === uid
}

/**
 * Claims a username atomically: usernames/{name} points at the uid and the profile is updated in the same
 * transaction, releasing the old name. Security rules check both halves agree.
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

export const loadProfile = async (uid: string): Promise<Profile | null> => {
	const snap = await getDoc(profileDoc(uid))
	return snap.exists() ? ({ ...(snap.data() as Profile), uid } as Profile) : null
}
