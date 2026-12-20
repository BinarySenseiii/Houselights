import { ensureAccount, profileDoc } from '@/features/profile/firestore'
import { Profile } from '@/features/profile/types'
import { auth, authProvider, isFirebaseConfigured } from '@/services/firebase'
import { FirebaseError } from 'firebase/app'
import { User, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth'
import { onSnapshot } from 'firebase/firestore'
import React, { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'

interface AuthContextValue {
	user: User | null
	profile: Profile | null
	/** True until Firebase has told us whether someone is signed in. */
	loading: boolean
	signIn: () => Promise<void>
	signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
	const [user, setUser] = useState<User | null>(null)
	const [profile, setProfile] = useState<Profile | null>(null)
	const [loading, setLoading] = useState(isFirebaseConfigured)

	useEffect(() => {
		if (!isFirebaseConfigured) return
		return onAuthStateChanged(auth, next => {
			setUser(next)
			if (!next) {
				setProfile(null)
				setLoading(false)
			}
		})
	}, [])

	useEffect(() => {
		if (!user) return
		// Listen to the profile straight away; on a first sign-in it appears once ensureAccount creates it.
		const unsubscribe = onSnapshot(
			profileDoc(user.uid),
			snap => {
				if (!snap.exists()) return
				setProfile({ ...(snap.data() as Profile), uid: user.uid })
				setLoading(false)
			},
			error => {
				console.error('Could not load the profile', error)
				setLoading(false)
			},
		)
		ensureAccount(user).catch(error => {
			console.error('Could not create the account documents', error)
			setLoading(false)
		})
		return unsubscribe
	}, [user])

	const signIn = useCallback(async () => {
		if (!isFirebaseConfigured) {
			toast.error('Sign-in is not available yet: Firebase is not configured.')
			return
		}
		try {
			await signInWithPopup(auth, authProvider)
		} catch (error) {
			const code = error instanceof FirebaseError ? error.code : ''
			if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
			toast.error(code === 'auth/popup-blocked' ? 'Allow pop-ups for this site to sign in.' : 'Sign-in failed. Try again.')
		}
	}, [])

	const signOut = useCallback(async () => {
		await firebaseSignOut(auth)
		toast.success('Signed out')
	}, [])

	const value = useMemo(() => ({ user, profile, loading, signIn, signOut }), [user, profile, loading, signIn, signOut])

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
	const context = useContext(AuthContext)
	if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
	return context
}
