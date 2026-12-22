import { collectionsRef } from '@/features/collections/firestore'
import { discussionsRef } from '@/features/community/firestore'
import { LibraryEntry } from '@/features/library/types'
import { db } from '@/services/firebase'
import { useQuery } from '@tanstack/react-query'
import { Timestamp, collection, getCountFromServer, getDocs, limit, query, where } from 'firebase/firestore'
import ms from 'ms'
import { useMemo } from 'react'
import { AchievementInput, summarize } from './engine'

const toDate = (t: unknown) => (t instanceof Timestamp ? t.toDate() : null)

/**
 * Reviews, collections and discussions for one user. Visitors only count public collections, because that
 * is all they can read; the owner counts every collection they own.
 */
const fetchCommunity = async (uid: string, isOwner: boolean) => {
	const [reviews, collections, discussions] = await Promise.all([
		getDocs(query(collection(db, 'reviews'), where('uid', '==', uid), limit(1000))),
		getCountFromServer(
			isOwner
				? query(collectionsRef, where('ownerUid', '==', uid))
				: query(collectionsRef, where('ownerUid', '==', uid), where('visibility', '==', 'public')),
		),
		getCountFromServer(query(discussionsRef, where('authorUid', '==', uid))),
	])
	return {
		reviews: reviews.docs.map(d => ({ createdAt: toDate(d.data().createdAt) })),
		collections: collections.data().count,
		discussions: discussions.data().count,
	}
}

export const useAchievements = (uid: string | null | undefined, entries: LibraryEntry[], isOwner: boolean) => {
	const community = useQuery({
		queryKey: ['achievements', uid, isOwner],
		queryFn: () => fetchCommunity(uid as string, isOwner),
		enabled: !!uid,
		staleTime: ms('2m'),
	})

	const input = useMemo<AchievementInput>(
		() => ({
			watched: entries
				.filter(e => e.status === 'watched' || e.status === 'rewatch')
				.map(e => ({ genres: e.genres, language: e.language, runtime: e.runtime, year: e.year, watchedAt: e.watchedAt?.toDate?.() ?? null })),
			favorites: entries.filter(e => e.favorite).length,
			reviews: community.data?.reviews ?? [],
			collections: community.data?.collections ?? 0,
			discussions: community.data?.discussions ?? 0,
		}),
		[entries, community.data],
	)

	const summary = useMemo(() => summarize(input), [input])
	return { input, summary, loading: community.isLoading, error: community.isError }
}
