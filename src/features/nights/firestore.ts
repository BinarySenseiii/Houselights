import { actorFrom, sendNotification } from '@/features/notifications/firestore'
import { resolveUsername } from '@/features/profile/firestore'
import { Profile } from '@/features/profile/types'
import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import {
	Timestamp,
	addDoc,
	arrayRemove,
	arrayUnion,
	collection,
	deleteDoc,
	doc,
	getDocs,
	limit,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	updateDoc,
	where,
	writeBatch,
} from 'firebase/firestore'
import { MESSAGE_MAX, NIGHT_MEMBERS_MAX } from './logic'

export interface PickedMovie {
	tmdbId: string
	title: string
	year: number | null
	poster: string
}

/** nights/{id}. Members and people with a pending invite can read it; only the host changes its details. */
export interface Night {
	id: string
	hostUid: string
	hostName: string
	title: string
	description: string
	scheduledAt: Timestamp | null
	members: string[]
	invited: string[]
	picked: PickedMovie | null
	createdAt: Timestamp | null
	updatedAt: Timestamp | null
}

export interface Pick extends PickedMovie {
	addedBy: string
	addedByName: string
	addedAt: Timestamp | null
}

export interface ChatMessage {
	id: string
	uid: string
	name: string
	photo: string
	body: string
	createdAt: Timestamp | null
}

export const nightsRef = collection(db, 'nights')
export const nightDoc = (id: string) => doc(db, 'nights', id)
export const picksRef = (id: string) => collection(db, 'nights', id, 'picks')
export const votesRef = (id: string) => collection(db, 'nights', id, 'votes')
export const messagesRef = (id: string) => collection(db, 'nights', id, 'messages')

export const myNightsQuery = (uid: string) => query(nightsRef, where('members', 'array-contains', uid), limit(100))
export const myInvitesQuery = (uid: string) => query(nightsRef, where('invited', 'array-contains', uid), limit(50))
export const messagesQuery = (id: string) => query(messagesRef(id), orderBy('createdAt', 'asc'), limit(300))

export const nightHref = (id: string) => `/nights/${id}`

export const createNight = async (
	user: User,
	profile: Profile | null,
	input: { title: string; description: string; scheduledAt: Date | null },
) => {
	const actor = actorFrom(user, profile)
	const ref = await addDoc(nightsRef, {
		hostUid: user.uid,
		hostName: actor.name,
		title: input.title.trim(),
		description: input.description.trim(),
		scheduledAt: input.scheduledAt ? Timestamp.fromDate(input.scheduledAt) : null,
		members: [user.uid],
		invited: [],
		picked: null,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp(),
	})
	return ref.id
}

export const updateNight = (id: string, input: { title: string; description: string; scheduledAt: Date | null }) =>
	updateDoc(nightDoc(id), {
		title: input.title.trim(),
		description: input.description.trim(),
		scheduledAt: input.scheduledAt ? Timestamp.fromDate(input.scheduledAt) : null,
		updatedAt: serverTimestamp(),
	})

export type InviteResult = { ok: true; uid: string } | { ok: false; error: string }

/** Invites someone by username. They see the night and can join or decline; nothing changes until they answer. */
export const inviteToNight = async (night: Night, user: User, profile: Profile | null, username: string): Promise<InviteResult> => {
	const uid = await resolveUsername(username.replace(/^@/, ''))
	if (!uid) return { ok: false, error: 'No one has that username.' }
	if (night.members.includes(uid)) return { ok: false, error: uid === user.uid ? 'You’re already in this movie night.' : 'They’re already in.' }
	if (night.invited.includes(uid)) return { ok: false, error: 'They’ve already been invited.' }
	if (night.members.length + night.invited.length >= NIGHT_MEMBERS_MAX) return { ok: false, error: `A movie night can have up to ${NIGHT_MEMBERS_MAX} people.` }
	await updateDoc(nightDoc(night.id), { invited: arrayUnion(uid), updatedAt: serverTimestamp() })
	await sendNotification(uid, actorFrom(user, profile), { type: 'night_invite', subject: night.title, href: nightHref(night.id) }, `night_invite_${night.id}`)
	return { ok: true, uid }
}

export const cancelInvite = (id: string, uid: string) => updateDoc(nightDoc(id), { invited: arrayRemove(uid), updatedAt: serverTimestamp() })

export const acceptInvite = (id: string, uid: string) =>
	updateDoc(nightDoc(id), { members: arrayUnion(uid), invited: arrayRemove(uid), updatedAt: serverTimestamp() })

export const declineInvite = (id: string, uid: string) => updateDoc(nightDoc(id), { invited: arrayRemove(uid), updatedAt: serverTimestamp() })

export const leaveNight = async (id: string, uid: string) => {
	await deleteDoc(doc(votesRef(id), uid)).catch(() => undefined)
	await updateDoc(nightDoc(id), { members: arrayRemove(uid), updatedAt: serverTimestamp() })
}

export const removeMember = (id: string, uid: string) => updateDoc(nightDoc(id), { members: arrayRemove(uid), updatedAt: serverTimestamp() })

export const addPick = (id: string, user: User, profile: Profile | null, movie: PickedMovie) =>
	setDoc(doc(picksRef(id), movie.tmdbId), {
		tmdbId: movie.tmdbId,
		title: movie.title.slice(0, 300),
		year: movie.year,
		poster: movie.poster,
		addedBy: user.uid,
		addedByName: actorFrom(user, profile).name,
		addedAt: serverTimestamp(),
	})

export const removePick = (id: string, tmdbId: string) => deleteDoc(doc(picksRef(id), tmdbId))

/** One vote per member; voting again moves it. */
export const castVote = (id: string, uid: string, tmdbId: string) => setDoc(doc(votesRef(id), uid), { tmdbId, updatedAt: serverTimestamp() })
export const clearVote = (id: string, uid: string) => deleteDoc(doc(votesRef(id), uid))

/** Settles the movie and tells everyone else in the night. */
export const settlePick = async (night: Night, user: User, profile: Profile | null, movie: PickedMovie | null) => {
	await updateDoc(nightDoc(night.id), { picked: movie, updatedAt: serverTimestamp() })
	if (!movie) return
	const actor = actorFrom(user, profile)
	await Promise.all(
		night.members
			.filter(uid => uid !== user.uid)
			.map(uid => sendNotification(uid, actor, { type: 'night_picked', subject: night.title, href: nightHref(night.id) })),
	)
}

export const sendMessage = (id: string, user: User, profile: Profile | null, body: string) => {
	const actor = actorFrom(user, profile)
	return addDoc(messagesRef(id), {
		uid: user.uid,
		name: actor.name,
		photo: actor.photo,
		body: body.trim().slice(0, MESSAGE_MAX),
		createdAt: serverTimestamp(),
	})
}

export const deleteMessage = (id: string, messageId: string) => deleteDoc(doc(messagesRef(id), messageId))

/** Deletes the night with its shortlist, votes, chat and screening. Host only. */
export const deleteNight = async (id: string) => {
	const parts = await Promise.all([
		getDocs(picksRef(id)),
		getDocs(votesRef(id)),
		getDocs(messagesRef(id)),
		getDocs(collection(db, 'nights', id, 'viewers')),
		getDocs(collection(db, 'nights', id, 'live')),
		getDocs(collection(db, 'nights', id, 'afk')),
	])
	const refs = parts.flatMap(p => p.docs.map(d => d.ref))
	for (let i = 0; i < refs.length; i += 450) {
		const batch = writeBatch(db)
		refs.slice(i, i + 450).forEach(r => batch.delete(r))
		await batch.commit()
	}
	await deleteDoc(nightDoc(id))
}
