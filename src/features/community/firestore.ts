import { actorFrom, sendNotification } from '@/features/notifications/firestore'
import { usernameDoc } from '@/features/profile/firestore'
import { Profile } from '@/features/profile/types'
import { publishActivity, removeActivityFor } from '@/features/social/firestore'
import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import {
	Timestamp,
	collection,
	deleteDoc,
	doc,
	getCountFromServer,
	getDoc,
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
import { extractMentions } from './mentions'

export interface Discussion {
	id: string
	authorUid: string
	authorName: string
	authorPhoto: string
	authorUsername: string | null
	title: string
	body: string
	movieId: string | null
	movieTitle: string | null
	/** Poll options, or null for no poll. */
	poll: string[] | null
	mentions: string[]
	commentCount: number
	createdAt: Timestamp | null
	lastActivityAt: Timestamp | null
}

export interface Comment {
	id: string
	authorUid: string
	authorName: string
	authorPhoto: string
	authorUsername: string | null
	body: string
	mentions: string[]
	deleted: boolean
	createdAt: Timestamp | null
}

export const discussionsRef = collection(db, 'discussions')
export const discussionDoc = (id: string) => doc(db, 'discussions', id)
export const commentsRef = (id: string) => collection(db, 'discussions', id, 'comments')
export const votesRef = (id: string) => collection(db, 'discussions', id, 'votes')
export const voteDoc = (id: string, uid: string) => doc(db, 'discussions', id, 'votes', uid)

export const latestDiscussionsQuery = (max = 50) => query(discussionsRef, orderBy('lastActivityAt', 'desc'), limit(max))
export const movieDiscussionsQuery = (movieId: string) => query(discussionsRef, where('movieId', '==', movieId), limit(20))
export const commentsQuery = (id: string) => query(commentsRef(id), orderBy('createdAt', 'asc'), limit(300))

export const discussionHref = (id: string) => `/community/${id}`

const author = (user: User, profile: Profile | null) => ({
	authorUid: user.uid,
	authorName: (profile?.displayName || user.displayName || 'Movie fan').slice(0, 50),
	authorPhoto: profile?.photoURL || user.photoURL || '',
	authorUsername: profile?.username ?? null,
})

/** @usernames to uids. Unknown names and you yourself are dropped. */
export const resolveMentions = async (text: string, self: string): Promise<string[]> => {
	const names = extractMentions(text)
	const found = await Promise.all(
		names.map(name =>
			getDoc(usernameDoc(name))
				.then(s => (s.exists() ? (s.data().uid as string) : null))
				.catch(() => null),
		),
	)
	return Array.from(new Set(found.filter((uid): uid is string => !!uid && uid !== self)))
}

const notifyMentions = async (uids: string[], user: User, profile: Profile | null, subject: string, href: string) => {
	const actor = actorFrom(user, profile)
	await Promise.all(uids.map(uid => sendNotification(uid, actor, { type: 'mention', subject, href })))
}

export interface DiscussionInput {
	title: string
	body: string
	movie: { movieId: string; title: string } | null
	poll: string[] | null
}

export const createDiscussion = async (user: User, profile: Profile | null, input: DiscussionInput) => {
	const mentions = await resolveMentions(input.body, user.uid)
	const ref = doc(discussionsRef)
	await setDoc(ref, {
		...author(user, profile),
		title: input.title.trim(),
		body: input.body.trim(),
		movieId: input.movie?.movieId ?? null,
		movieTitle: input.movie?.title.slice(0, 300) ?? null,
		poll: input.poll,
		mentions,
		commentCount: 0,
		createdAt: serverTimestamp(),
		lastActivityAt: serverTimestamp(),
	})
	const href = discussionHref(ref.id)
	await notifyMentions(mentions, user, profile, `“${input.title.trim()}”`, href)
	publishActivity(user, profile, { type: 'discussion', subject: input.title.trim(), href })
	return ref.id
}

export const addComment = async (discussion: Discussion, user: User, profile: Profile | null, body: string) => {
	const mentions = await resolveMentions(body, user.uid)
	const ref = doc(commentsRef(discussion.id))
	const batch = writeBatch(db)
	batch.set(ref, { ...author(user, profile), body: body.trim(), mentions, deleted: false, createdAt: serverTimestamp() })
	batch.update(discussionDoc(discussion.id), {
		commentCount: increment(1),
		lastCommentChange: ref.id,
		lastActivityAt: serverTimestamp(),
	})
	await batch.commit()
	const href = `${discussionHref(discussion.id)}#comment-${ref.id}`
	const actor = actorFrom(user, profile)
	await sendNotification(discussion.authorUid, actor, { type: 'discussion_comment', subject: discussion.title, href })
	await notifyMentions(
		mentions.filter(uid => uid !== discussion.authorUid),
		user,
		profile,
		`“${discussion.title}”`,
		href,
	)
}

/** Comments are blanked rather than removed, so the conversation around them still reads. */
export const blankComment = (discussionId: string, commentId: string) =>
	updateDoc(doc(commentsRef(discussionId), commentId), { body: '', deleted: true, updatedAt: serverTimestamp() })

export const deleteDiscussion = async (id: string) => {
	const [snap, comments, votes] = await Promise.all([getDoc(discussionDoc(id)), getDocs(commentsRef(id)), getDocs(votesRef(id))])
	const authorUid = snap.exists() ? (snap.data().authorUid as string) : null
	const refs = [...comments.docs, ...votes.docs].map(d => d.ref)
	for (let i = 0; i < refs.length; i += 450) {
		const batch = writeBatch(db)
		refs.slice(i, i + 450).forEach(r => batch.delete(r))
		if (i + 450 >= refs.length) batch.delete(discussionDoc(id))
		await batch.commit()
	}
	if (!refs.length) await deleteDoc(discussionDoc(id))
	if (authorUid) await removeActivityFor(authorUid, 'discussion', href => href === discussionHref(id))
}

export const castVote = (discussionId: string, uid: string, option: number) =>
	setDoc(voteDoc(discussionId, uid), { option, updatedAt: serverTimestamp() })

export const removeVote = (discussionId: string, uid: string) => deleteDoc(voteDoc(discussionId, uid))

export const countVotes = async (discussionId: string, options: number) =>
	Promise.all(
		Array.from({ length: options }, (_, i) =>
			getCountFromServer(query(votesRef(discussionId), where('option', '==', i))).then(s => s.data().count),
		),
	)
