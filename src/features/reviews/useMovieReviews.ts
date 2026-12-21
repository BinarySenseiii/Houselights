import { useAuth } from '@/features/auth/AuthProvider'
import { isFirebaseConfigured } from '@/services/firebase'
import { onSnapshot } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import {
	Reaction,
	Reply,
	Review,
	fetchCommunityRating,
	movieReviewsQuery,
	reactionDoc,
	repliesQuery,
} from './firestore'
import { averageRating, sortReviews } from './sort'

const normalise = (id: string, data: Partial<Review>): Review => ({
	...(data as Review),
	movieTitle: data.movieTitle ?? '',
	rating: data.rating ?? null,
	likeCount: data.likeCount ?? 0,
	helpfulCount: data.helpfulCount ?? 0,
	replyCount: data.replyCount ?? 0,
	username: data.username ?? null,
	photoURL: data.photoURL ?? '',
	id,
})

const normaliseReply = (id: string, data: Partial<Reply>): Reply => ({
	...(data as Reply),
	parentId: data.parentId ?? null,
	deleted: data.deleted ?? false,
	username: data.username ?? null,
	photoURL: data.photoURL ?? '',
	id,
})

/** Live community reviews for one movie, newest first. */
export const useMovieReviews = (movieId: string | undefined) => {
	const [reviews, setReviews] = useState<Review[]>([])
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		if (!movieId || !isFirebaseConfigured) {
			setLoading(false)
			return
		}
		setLoading(true)
		return onSnapshot(
			movieReviewsQuery(movieId),
			snap => {
				setReviews(sortReviews(snap.docs.map(d => normalise(d.id, d.data() as Partial<Review>)), 'newest'))
				setLoading(false)
			},
			error => {
				console.error('Could not load reviews', error)
				setLoading(false)
			},
		)
	}, [movieId])

	return { reviews, loading }
}

/**
 * Community rating. The loaded reviews give an instant figure; the server count replaces it, so movies
 * with more reviews than one page still average every rating.
 */
export const useCommunityRating = (movieId: string | undefined, reviews: Review[]) => {
	const local = useMemo(() => averageRating(reviews.map(r => r.rating)), [reviews])
	const [server, setServer] = useState<{ average: number | null; count: number } | null>(null)
	const signature = reviews.map(r => `${r.id}:${r.rating}`).join(',')

	useEffect(() => {
		if (!movieId || !isFirebaseConfigured || !signature) {
			setServer(null)
			return
		}
		let cancelled = false
		fetchCommunityRating(movieId)
			.then(result => !cancelled && setServer(result))
			.catch(() => !cancelled && setServer(null))
		return () => {
			cancelled = true
		}
	}, [movieId, signature])

	return server && server.count >= local.count ? server : local
}

/** The signed-in user's reaction to one review. */
export const useMyReaction = (reviewId: string) => {
	const { user } = useAuth()
	const [reaction, setReaction] = useState<Reaction | null>(null)

	useEffect(() => {
		if (!user) {
			setReaction(null)
			return
		}
		return onSnapshot(
			reactionDoc(reviewId, user.uid),
			snap => setReaction(snap.exists() ? (snap.data() as Reaction) : null),
			() => setReaction(null),
		)
	}, [reviewId, user])

	return reaction
}

export const useReplies = (reviewId: string, enabled: boolean) => {
	const [replies, setReplies] = useState<Reply[]>([])
	const [loading, setLoading] = useState(enabled)

	useEffect(() => {
		if (!enabled) return
		setLoading(true)
		return onSnapshot(
			repliesQuery(reviewId),
			snap => {
				setReplies(snap.docs.map(d => normaliseReply(d.id, d.data() as Partial<Reply>)))
				setLoading(false)
			},
			error => {
				console.error('Could not load replies', error)
				setLoading(false)
			},
		)
	}, [reviewId, enabled])

	return { replies, loading }
}
