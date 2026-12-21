import { useAuth } from '@/features/auth/AuthProvider'
import { profileDoc } from '@/features/profile/firestore'
import { Profile } from '@/features/profile/types'
import { getDoc, onSnapshot, Query } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { collectionDoc, itemsQuery, ownedQuery, publicByOwnerQuery, sharedWithQuery } from './firestore'
import { Collection, CollectionItem, sortItems } from './types'

const toCollection = (id: string, data: Partial<Collection>): Collection => ({
	...(data as Collection),
	description: data.description ?? '',
	collaborators: data.collaborators ?? [],
	coverPosters: data.coverPosters ?? [],
	itemCount: data.itemCount ?? 0,
	ownerUsername: data.ownerUsername ?? null,
	id,
})

const byRecent = (a: Collection, b: Collection) =>
	(b.updatedAt?.toMillis() ?? Number.MAX_SAFE_INTEGER) - (a.updatedAt?.toMillis() ?? Number.MAX_SAFE_INTEGER)

const useCollectionsQuery = (q: Query | null) => {
	const [collections, setCollections] = useState<Collection[]>([])
	const [loading, setLoading] = useState(!!q)

	useEffect(() => {
		if (!q) {
			setCollections([])
			setLoading(false)
			return
		}
		setLoading(true)
		return onSnapshot(
			q,
			snap => {
				setCollections(snap.docs.map(d => toCollection(d.id, d.data() as Partial<Collection>)).sort(byRecent))
				setLoading(false)
			},
			error => {
				console.error('Could not load collections', error)
				setLoading(false)
			},
		)
	}, [q])

	return { collections, loading }
}

/** Collections the signed-in user owns, and those shared with them. */
export const useMyCollections = () => {
	const { user } = useAuth()
	const owned = useCollectionsQuery(useMemo(() => (user ? ownedQuery(user.uid) : null), [user]))
	const shared = useCollectionsQuery(useMemo(() => (user ? sharedWithQuery(user.uid) : null), [user]))
	return {
		owned: owned.collections,
		shared: shared.collections,
		all: [...owned.collections, ...shared.collections].sort(byRecent),
		loading: owned.loading || shared.loading,
	}
}

export const usePublicCollections = (uid: string | undefined) =>
	useCollectionsQuery(useMemo(() => (uid ? publicByOwnerQuery(uid) : null), [uid]))

type CollectionState = { status: 'loading' } | { status: 'unavailable' } | { status: 'ready'; collection: Collection }

/** One collection, live. Private collections read as unavailable to anyone outside them. */
export const useCollection = (id: string | undefined) => {
	const { user, loading: authLoading } = useAuth()
	const [state, setState] = useState<CollectionState>({ status: 'loading' })

	useEffect(() => {
		if (!id || authLoading) return
		setState({ status: 'loading' })
		return onSnapshot(
			collectionDoc(id),
			snap =>
				setState(
					snap.exists()
						? { status: 'ready', collection: toCollection(snap.id, snap.data() as Partial<Collection>) }
						: { status: 'unavailable' },
				),
			() => setState({ status: 'unavailable' }),
		)
		// Re-subscribe after sign-in changes: a private collection becomes readable to its members.
	}, [id, user?.uid, authLoading])

	return state
}

export const useCollectionItems = (id: string | undefined, enabled: boolean) => {
	const [items, setItems] = useState<CollectionItem[]>([])
	const [loading, setLoading] = useState(enabled)

	useEffect(() => {
		if (!id || !enabled) return
		setLoading(true)
		return onSnapshot(
			itemsQuery(id),
			snap => {
				setItems(sortItems(snap.docs.map(d => { const data = d.data() as CollectionItem; return { ...data, note: data.note ?? '' } })))
				setLoading(false)
			},
			error => {
				console.error('Could not load the collection', error)
				setLoading(false)
			},
		)
	}, [id, enabled])

	return { items, loading }
}

/** Public profiles for a list of uids, for showing collaborators. */
export const useProfiles = (uids: string[]) => {
	const key = uids.join(',')
	const [profiles, setProfiles] = useState<Profile[]>([])

	useEffect(() => {
		if (!key) {
			setProfiles([])
			return
		}
		let cancelled = false
		Promise.all(key.split(',').map(uid => getDoc(profileDoc(uid))))
			.then(snaps => {
				if (cancelled) return
				setProfiles(snaps.filter(s => s.exists()).map(s => ({ ...(s.data() as Profile), uid: s.id })))
			})
			.catch(() => !cancelled && setProfiles([]))
		return () => {
			cancelled = true
		}
	}, [key])

	return profiles
}
