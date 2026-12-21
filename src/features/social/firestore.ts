import { actorFrom, sendNotification } from '@/features/notifications/firestore'
import { Profile } from '@/features/profile/types'
import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import {
	Timestamp,
	addDoc,
	collection,
	deleteDoc,
	doc,
	getCountFromServer,
	getDocs,
	limit,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	where,
	writeBatch,
} from 'firebase/firestore'

/* ---------- follows/{follower}_{followee} ---------- */

export const followId = (follower: string, followee: string) => `${follower}_${followee}`
export const followDoc = (follower: string, followee: string) => doc(db, 'follows', followId(follower, followee))
export const followersQuery = (uid: string) => query(collection(db, 'follows'), where('followee', '==', uid), limit(200))
export const followingQuery = (uid: string) => query(collection(db, 'follows'), where('follower', '==', uid), limit(200))

export interface Follow {
	follower: string
	followee: string
	createdAt: Timestamp | null
}

export const follow = async (user: User, profile: Profile | null, target: { uid: string; username: string | null }) => {
	await setDoc(followDoc(user.uid, target.uid), { follower: user.uid, followee: target.uid, createdAt: serverTimestamp() })
	const href = profile?.username ? `/u/${profile.username}` : '/feed'
	await sendNotification(target.uid, actorFrom(user, profile), { type: 'follow', subject: '', href }, `follow_${user.uid}`)
}

export const unfollow = (follower: string, followee: string) => deleteDoc(followDoc(follower, followee))

export const countFollows = async (uid: string) => {
	const [followers, following] = await Promise.all([
		getCountFromServer(query(collection(db, 'follows'), where('followee', '==', uid))),
		getCountFromServer(query(collection(db, 'follows'), where('follower', '==', uid))),
	])
	return { followers: followers.data().count, following: following.data().count }
}

/* ---------- blocks/{blocker}_{blocked} ---------- */

export const blockDoc = (blocker: string, blocked: string) => doc(db, 'blocks', `${blocker}_${blocked}`)
export const myBlocksQuery = (uid: string) => query(collection(db, 'blocks'), where('blocker', '==', uid), limit(500))

/** Blocks someone and removes any follow between you, both ways. */
export const block = async (blocker: string, blocked: string) => {
	const batch = writeBatch(db)
	batch.set(blockDoc(blocker, blocked), { blocker, blocked, createdAt: serverTimestamp() })
	batch.delete(followDoc(blocker, blocked))
	batch.delete(followDoc(blocked, blocker))
	await batch.commit()
}

export const unblock = (blocker: string, blocked: string) => deleteDoc(blockDoc(blocker, blocked))

/* ---------- activity/{id} ---------- */

export const ACTIVITY_TYPES = ['review', 'watched', 'favorite', 'collection', 'discussion'] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

export interface Activity {
	id: string
	actorUid: string
	actorName: string
	actorPhoto: string
	actorUsername: string | null
	type: ActivityType
	subject: string
	image: string
	href: string
	rating: number | null
	createdAt: Timestamp | null
}

export type ActivityInput = Pick<Activity, 'type' | 'subject' | 'href'> & Partial<Pick<Activity, 'image' | 'rating'>>

export const activityCollection = collection(db, 'activity')
export const actorActivityQuery = (uids: string[], max = 30) =>
	query(activityCollection, where('actorUid', 'in', uids), orderBy('createdAt', 'desc'), limit(max))
export const recentActivityQuery = (max = 40) => query(activityCollection, orderBy('createdAt', 'desc'), limit(max))

/**
 * Publishes something to followers' feeds. Best-effort: the action itself already succeeded, so a failed
 * activity write is logged, not shown. Watching and favouriting stay off the feed for private profiles.
 */
export const publishActivity = async (user: User, profile: Profile | null, input: ActivityInput) => {
	if (profile?.isPrivate && (input.type === 'watched' || input.type === 'favorite')) return
	try {
		await addDoc(activityCollection, {
			actorUid: user.uid,
			actorName: (profile?.displayName || user.displayName || 'Movie fan').slice(0, 50),
			actorPhoto: profile?.photoURL || user.photoURL || '',
			actorUsername: profile?.username ?? null,
			type: input.type,
			subject: input.subject.slice(0, 200),
			image: input.image ?? '',
			href: input.href,
			rating: input.rating ?? null,
			createdAt: serverTimestamp(),
		})
	} catch (err) {
		console.error('Could not publish activity', err)
	}
}

/** Going private removes past watched and favourite activity, so the feed matches the profile. */
export const removeLibraryActivity = async (uid: string) => {
	const snap = await getDocs(query(activityCollection, where('actorUid', '==', uid), limit(500)))
	const refs = snap.docs.filter(d => ['watched', 'favorite'].includes(d.data().type)).map(d => d.ref)
	for (let i = 0; i < refs.length; i += 450) {
		const batch = writeBatch(db)
		refs.slice(i, i + 450).forEach(r => batch.delete(r))
		await batch.commit()
	}
}

export const deleteActivity = (id: string) => deleteDoc(doc(db, 'activity', id))

/**
 * Removes feed entries that point at something that no longer exists (a deleted review, collection or
 * discussion). Best effort: the deletion itself has already happened, so a failure here is only logged.
 */
export const removeActivityFor = async (actorUid: string, type: ActivityType, matches: (href: string) => boolean) => {
	try {
		const snap = await getDocs(
			query(activityCollection, where('actorUid', '==', actorUid), where('type', '==', type), limit(200)),
		)
		await Promise.all(snap.docs.filter(d => matches(String(d.data().href ?? ''))).map(d => deleteDoc(d.ref)))
	} catch (err) {
		console.error('Could not remove activity', err)
	}
}
