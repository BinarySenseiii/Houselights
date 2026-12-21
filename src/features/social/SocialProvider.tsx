import { useAuth } from '@/features/auth/AuthProvider'
import { isFirebaseConfigured } from '@/services/firebase'
import { onSnapshot } from 'firebase/firestore'
import React, { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react'
import { followingQuery, myBlocksQuery } from './firestore'

interface SocialContextValue {
	/** People you follow. */
	following: Set<string>
	/** People you blocked. Their reviews, replies, discussions and activity are hidden from you. */
	blocked: Set<string>
	loading: boolean
}

const SocialContext = createContext<SocialContextValue>({ following: new Set(), blocked: new Set(), loading: false })

/** One live listener each for follows and blocks, shared by every page. */
export const SocialProvider = ({ children }: { children: ReactNode }) => {
	const { user } = useAuth()
	const [following, setFollowing] = useState<Set<string>>(new Set())
	const [blocked, setBlocked] = useState<Set<string>>(new Set())
	const [loading, setLoading] = useState(false)

	useEffect(() => {
		if (!user || !isFirebaseConfigured) {
			setFollowing(new Set())
			setBlocked(new Set())
			return
		}
		setLoading(true)
		const offFollowing = onSnapshot(
			followingQuery(user.uid),
			snap => {
				setFollowing(new Set(snap.docs.map(d => d.data().followee as string)))
				setLoading(false)
			},
			err => {
				console.error('Could not load follows', err)
				setLoading(false)
			},
		)
		const offBlocks = onSnapshot(
			myBlocksQuery(user.uid),
			snap => setBlocked(new Set(snap.docs.map(d => d.data().blocked as string))),
			err => console.error('Could not load blocks', err),
		)
		return () => {
			offFollowing()
			offBlocks()
		}
	}, [user])

	const value = useMemo(() => ({ following, blocked, loading }), [following, blocked, loading])
	return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>
}

export const useSocial = () => useContext(SocialContext)
