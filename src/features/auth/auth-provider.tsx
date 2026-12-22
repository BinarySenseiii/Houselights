'use client'

import { auth, googleProvider, isFirebaseConfigured } from '@/lib/firebase'
import {
	createUserWithEmailAndPassword,
	onAuthStateChanged,
	reload,
	sendEmailVerification,
	sendPasswordResetEmail,
	signInWithEmailAndPassword,
	signInWithPopup,
	signOut as firebaseSignOut,
	updateProfile,
	type User,
} from 'firebase/auth'
import { onSnapshot } from 'firebase/firestore'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { type Profile } from '@/features/profile/profile'
import {
	UsernameTakenError,
	claimUsername,
	ensureAccount,
	isUsernameAvailable,
	profileDoc,
	saveDisplayName,
} from '@/features/profile/profile-repository'
import { setSessionHint } from './session-cookie'

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in'

export interface SignUpInput {
	name: string
	username: string
	email: string
	password: string
}

interface AuthContextValue {
	user: User | null
	profile: Profile | null
	status: AuthStatus
	/** Whether this account signs in with a password (and so can verify its email and reset its password). */
	usesPassword: boolean
	signInWithGoogle: () => Promise<void>
	signInWithEmail: (email: string, password: string) => Promise<void>
	signUpWithEmail: (input: SignUpInput) => Promise<void>
	sendPasswordReset: (email: string) => Promise<void>
	resendVerification: () => Promise<void>
	refreshUser: () => Promise<void>
	signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const continueUrl = (path: string) =>
	typeof window === 'undefined' ? undefined : { url: `${window.location.origin}${path}` }

/**
 * Who's signed in, their public profile, and every way to sign in, up or out. Accounts are Firebase Auth;
 * the profile (name, photo, username) lives in profiles/{uid} and is created on first sign-in.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<User | null>(null)
	const [profile, setProfile] = useState<Profile | null>(null)
	const [status, setStatus] = useState<AuthStatus>(isFirebaseConfigured ? 'loading' : 'signed-out')
	// Bumped after reload() so consumers see changes to the same User object (emailVerified).
	const [, setVersion] = useState(0)

	useEffect(() => {
		if (!isFirebaseConfigured) return
		return onAuthStateChanged(auth, next => {
			setUser(next)
			setSessionHint(!!next)
			if (!next) {
				setProfile(null)
				setStatus('signed-out')
			}
		})
	}, [])

	useEffect(() => {
		if (!user) return
		// Listen straight away: on a first sign-in the profile appears once ensureAccount creates it.
		const unsubscribe = onSnapshot(
			profileDoc(user.uid),
			snap => {
				if (!snap.exists()) return
				setProfile({ ...(snap.data() as Profile), uid: user.uid })
				setStatus('signed-in')
			},
			error => {
				console.error('Could not load the profile', error)
				setStatus('signed-in')
			},
		)
		ensureAccount(user).catch(error => {
			console.error('Could not create the account', error)
			setStatus('signed-in')
		})
		return unsubscribe
	}, [user])

	const requireFirebase = () => {
		if (!isFirebaseConfigured)
			throw Object.assign(new Error('Firebase is not configured'), { code: 'auth/operation-not-allowed' })
	}

	const signInWithGoogle = useCallback(async () => {
		requireFirebase()
		await signInWithPopup(auth, googleProvider)
	}, [])

	const signInWithEmail = useCallback(async (email: string, password: string) => {
		requireFirebase()
		await signInWithEmailAndPassword(auth, email.trim(), password)
	}, [])

	const signUpWithEmail = useCallback(async ({ name, username, email, password }: SignUpInput) => {
		requireFirebase()
		// Checked before the account exists, so a taken name doesn't leave a half-made account behind.
		if (!(await isUsernameAvailable(username))) throw new UsernameTakenError()
		const { user: created } = await createUserWithEmailAndPassword(auth, email.trim(), password)
		await updateProfile(created, { displayName: name.trim() })
		await ensureAccount(created, name)
		// The auth listener may have made the profile first, under a default name.
		await saveDisplayName(created.uid, name)
		await claimUsername(created.uid, null, username)
		await sendEmailVerification(created, continueUrl('/nights')).catch(() => undefined)
	}, [])

	const sendPasswordReset = useCallback(async (email: string) => {
		requireFirebase()
		await sendPasswordResetEmail(auth, email.trim(), continueUrl('/sign-in'))
	}, [])

	const resendVerification = useCallback(async () => {
		if (auth.currentUser) await sendEmailVerification(auth.currentUser, continueUrl('/nights'))
	}, [])

	const refreshUser = useCallback(async () => {
		if (!auth.currentUser) return
		await reload(auth.currentUser)
		setVersion(v => v + 1)
	}, [])

	const signOut = useCallback(async () => {
		await firebaseSignOut(auth)
		setSessionHint(false)
	}, [])

	const usesPassword = !!user?.providerData.some(p => p.providerId === 'password')

	const value = useMemo<AuthContextValue>(
		() => ({
			user,
			profile,
			status,
			usesPassword,
			signInWithGoogle,
			signInWithEmail,
			signUpWithEmail,
			sendPasswordReset,
			resendVerification,
			refreshUser,
			signOut,
		}),
		[
			user,
			profile,
			status,
			usesPassword,
			signInWithGoogle,
			signInWithEmail,
			signUpWithEmail,
			sendPasswordReset,
			resendVerification,
			refreshUser,
			signOut,
		],
	)

	return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
	const context = use(AuthContext)
	if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
	return context
}
