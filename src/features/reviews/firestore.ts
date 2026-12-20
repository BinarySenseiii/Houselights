import { Profile } from '@/features/profile/types'
import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
export { REVIEW_MAX, REVIEW_MIN, validateReview } from './validation'
import { Timestamp, collection, deleteDoc, doc, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore'

/** reviews/{movieId}_{uid}: one review per person per movie. No email is stored. */
export interface Review {
	id: string
	movieId: string
	uid: string
	displayName: string
	photoURL: string
	username: string | null
	body: string
	rating: number | null
	hasSpoilers: boolean
	createdAt: Timestamp | null
	updatedAt: Timestamp | null
}

export const reviewId = (movieId: string, uid: string) => `${movieId}_${uid}`
export const reviewDoc = (movieId: string, uid: string) => doc(db, 'reviews', reviewId(movieId, uid))
export const movieReviewsQuery = (movieId: string) =>
	query(collection(db, 'reviews'), where('movieId', '==', movieId), limit(50))

export const saveReview = (
	user: User,
	profile: Profile | null,
	movieId: string,
	input: { body: string; hasSpoilers: boolean },
	existing?: Review,
) =>
	setDoc(reviewDoc(movieId, user.uid), {
		movieId,
		uid: user.uid,
		displayName: (profile?.displayName || user.displayName || 'Movie fan').slice(0, 50),
		photoURL: profile?.photoURL || user.photoURL || '',
		username: profile?.username ?? null,
		body: input.body.trim(),
		rating: existing?.rating ?? null,
		hasSpoilers: input.hasSpoilers,
		createdAt: existing?.createdAt ?? serverTimestamp(),
		updatedAt: serverTimestamp(),
	})

export const deleteReview = (movieId: string, uid: string) => deleteDoc(reviewDoc(movieId, uid))

export const sortNewestFirst = (reviews: Review[]) =>
	[...reviews].sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()))
