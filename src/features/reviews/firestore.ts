import { slugify } from '@/features/movies/snapshot'
import { resolveMentions } from '@/features/community/firestore'
import { removeActivityFor } from '@/features/social/firestore'
import { actorFrom, sendNotification } from '@/features/notifications/firestore'
import { Profile } from '@/features/profile/types'
import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import {
	Timestamp,
	average,
	collection,
	count,
	doc,
	getAggregateFromServer,
	getDocs,
	increment,
	limit,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	updateDoc,
	where,
	writeBatch,
} from 'firebase/firestore'
export { REPLY_MAX, REVIEW_MAX, REVIEW_MIN, validateRating, validateReply, validateReview } from './validation'

/** reviews/{movieId}_{uid}: one review per person per movie. No email is stored. */
export interface Review {
	id: string
	movieId: string
	movieTitle: string
	uid: string
	displayName: string
	photoURL: string
	username: string | null
	body: string
	rating: number | null
	hasSpoilers: boolean
	likeCount: number
	helpfulCount: number
	replyCount: number
	createdAt: Timestamp | null
	updatedAt: Timestamp | null
}

/** reviews/{reviewId}/reactions/{uid}: one per person per review. */
export interface Reaction {
	like: boolean
	helpful: boolean
}
export type ReactionKind = keyof Reaction

/** reviews/{reviewId}/replies/{id}. parentId points at another reply, or is null for a reply to the review. */
export interface Reply {
	id: string
	uid: string
	displayName: string
	photoURL: string
	username: string | null
	body: string
	parentId: string | null
	deleted: boolean
	createdAt: Timestamp | null
}

export const reviewId = (movieId: string, uid: string) => `${movieId}_${uid}`
export const reviewRef = (id: string) => doc(db, 'reviews', id)
export const reviewDoc = (movieId: string, uid: string) => reviewRef(reviewId(movieId, uid))
export const reactionDoc = (id: string, uid: string) => doc(db, 'reviews', id, 'reactions', uid)
export const repliesCollection = (id: string) => collection(db, 'reviews', id, 'replies')
export const repliesQuery = (id: string) => query(repliesCollection(id), orderBy('createdAt', 'asc'), limit(200))

export const movieReviewsQuery = (movieId: string) =>
	query(collection(db, 'reviews'), where('movieId', '==', movieId), limit(200))

export const reviewHref = (review: Pick<Review, 'movieId' | 'uid' | 'movieTitle'>) =>
	`/movie/${slugify(review.movieTitle || 'movie')}?id=${review.movieId}#review-${review.uid}`

const author = (user: User, profile: Profile | null) => ({
	uid: user.uid,
	displayName: (profile?.displayName || user.displayName || 'Movie fan').slice(0, 50),
	photoURL: profile?.photoURL || user.photoURL || '',
	username: profile?.username ?? null,
})

export interface ReviewInput {
	body: string
	rating: number
	hasSpoilers: boolean
}

export const saveReview = async (
	user: User,
	profile: Profile | null,
	movie: { movieId: string; title: string },
	input: ReviewInput,
	existing?: Review,
) => {
	const fields = {
		...author(user, profile),
		body: input.body.trim(),
		rating: input.rating,
		hasSpoilers: input.hasSpoilers,
		updatedAt: serverTimestamp(),
	}
	if (existing) {
		// Only the author's own fields: the counters belong to everyone else's actions.
		const { uid: _uid, ...editable } = fields
		return updateDoc(reviewDoc(movie.movieId, user.uid), editable)
	}
	return setDoc(reviewDoc(movie.movieId, user.uid), {
		...fields,
		movieId: movie.movieId,
		movieTitle: movie.title.slice(0, 300),
		likeCount: 0,
		helpfulCount: 0,
		replyCount: 0,
		createdAt: serverTimestamp(),
	})
}

/** Deletes a review with its replies and reactions, so nothing is left pointing at it. */
export const deleteReview = async (movieId: string, uid: string) => {
	const id = reviewId(movieId, uid)
	const [replies, reactions] = await Promise.all([
		getDocs(repliesCollection(id)),
		getDocs(collection(db, 'reviews', id, 'reactions')),
	])
	const refs = [...replies.docs, ...reactions.docs].map(d => d.ref)
	// One batch holds 500 writes; the review goes in the last one.
	for (let i = 0; i < refs.length; i += 450) {
		const batch = writeBatch(db)
		refs.slice(i, i + 450).forEach(ref => batch.delete(ref))
		if (i + 450 >= refs.length) batch.delete(reviewRef(id))
		await batch.commit()
	}
	if (!refs.length) {
		const batch = writeBatch(db)
		batch.delete(reviewRef(id))
		await batch.commit()
	}
	await removeActivityFor(uid, 'review', href => href.includes(`id=${movieId}#`))
}

/** Likes or marks helpful (or undoes it). The reaction and the review's counter change together. */
export const toggleReaction = async (
	review: Review,
	user: User,
	profile: Profile | null,
	kind: ReactionKind,
	current: Reaction | null,
) => {
	const next: Reaction = { like: current?.like ?? false, helpful: current?.helpful ?? false }
	next[kind] = !next[kind]
	const batch = writeBatch(db)
	const ref = reactionDoc(review.id, user.uid)
	if (!next.like && !next.helpful) batch.delete(ref)
	else batch.set(ref, { uid: user.uid, ...next, updatedAt: serverTimestamp() })
	batch.update(reviewRef(review.id), { [kind === 'like' ? 'likeCount' : 'helpfulCount']: increment(next[kind] ? 1 : -1) })
	await batch.commit()

	if (next[kind]) {
		const type = kind === 'like' ? 'review_like' : 'review_helpful'
		await sendNotification(
			review.uid,
			actorFrom(user, profile),
			{ type, subject: review.movieTitle || 'a movie', href: reviewHref(review) },
			`${type}_${review.id}_${user.uid}`,
		)
	}
	return next
}

export const postReply = async (
	review: Review,
	user: User,
	profile: Profile | null,
	body: string,
	parent: Reply | null,
) => {
	const ref = doc(repliesCollection(review.id))
	const batch = writeBatch(db)
	batch.set(ref, {
		...author(user, profile),
		body: body.trim(),
		parentId: parent?.id ?? null,
		deleted: false,
		createdAt: serverTimestamp(),
	})
	batch.update(reviewRef(review.id), { replyCount: increment(1), lastReplyChange: ref.id })
	await batch.commit()

	const actor = actorFrom(user, profile)
	const input = { subject: review.movieTitle || 'a movie', href: reviewHref(review) }
	await sendNotification(review.uid, actor, { ...input, type: 'review_reply' })
	if (parent && parent.uid !== review.uid) await sendNotification(parent.uid, actor, { ...input, type: 'reply_reply' })
	// Mentions reach anyone named who isn't already told about this reply.
	const told = new Set([review.uid, parent?.uid])
	const mentioned = (await resolveMentions(body, user.uid)).filter(uid => !told.has(uid))
	await Promise.all(mentioned.map(uid => sendNotification(uid, actor, { ...input, type: 'mention', subject: `a reply about ${input.subject}` })))
}

/** A reply others have answered is blanked rather than removed, so the thread still reads. */
export const deleteReply = async (review: Review, reply: Reply, hasChildren: boolean) => {
	const ref = doc(repliesCollection(review.id), reply.id)
	if (hasChildren) {
		await updateDoc(ref, { body: '', deleted: true, updatedAt: serverTimestamp() })
		return
	}
	const batch = writeBatch(db)
	batch.delete(ref)
	batch.update(reviewRef(review.id), { replyCount: increment(-1), lastReplyChange: reply.id })
	await batch.commit()
}

/** Average of every community rating for a movie, counted on the server. */
export const fetchCommunityRating = async (movieId: string) => {
	const snap = await getAggregateFromServer(query(collection(db, 'reviews'), where('movieId', '==', movieId)), {
		average: average('rating'),
		count: count(),
	})
	const data = snap.data()
	return {
		average: typeof data.average === 'number' ? Math.round(data.average * 10) / 10 : null,
		count: data.count,
	}
}
