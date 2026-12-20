import { isFirebaseConfigured } from '@/services/firebase'
import { onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Review, movieReviewsQuery, sortNewestFirst } from './firestore'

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
				setReviews(sortNewestFirst(snap.docs.map(d => ({ ...(d.data() as Review), id: d.id }))))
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
