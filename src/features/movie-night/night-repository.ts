import { actorFrom, sendNotification } from '@/features/notifications/notification-repository'
import { resolveUsername } from '@/features/profile/profile-repository'
import { type Profile } from '@/features/profile/profile'
import { db } from '@/lib/firebase'
import { type User } from 'firebase/auth'
import {
	Bytes,
	Timestamp,
	addDoc,
	arrayRemove,
	arrayUnion,
	collection,
	deleteDoc,
	doc,
	getDoc,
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
import { type GifMedia, type MessageKind, type StickerMedia, VOICE_MAX_BYTES, type VoiceMedia } from './chat-media'
import { INVITE_DAYS, type InviteInfo, generateInviteCode } from './invite'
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
	/** The live invite link's code; only that code lets people join. */
	inviteCode: string | null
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
	/** Absent on messages from before stickers, GIFs and voice notes: those are text. */
	kind?: MessageKind
	body: string
	sticker?: StickerMedia
	gif?: GifMedia
	voice?: VoiceMedia
	createdAt: Timestamp | null
}

export const nightsRef = collection(db, 'nights')
export const nightDoc = (id: string) => doc(db, 'nights', id)
export const picksRef = (id: string) => collection(db, 'nights', id, 'picks')
export const votesRef = (id: string) => collection(db, 'nights', id, 'votes')
export const messagesRef = (id: string) => collection(db, 'nights', id, 'messages')
export const voiceRef = (id: string) => collection(db, 'nights', id, 'voice')
export const inviteDoc = (code: string) => doc(db, 'nightInvites', code)
const joinDoc = (id: string, uid: string) => doc(db, 'nights', id, 'joins', uid)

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

/** Saves the details, and keeps the invite link's preview (name and date) in step. */
export const updateNight = (
	id: string,
	input: { title: string; description: string; scheduledAt: Date | null },
	inviteCode?: string | null,
) => {
	const scheduledAt = input.scheduledAt ? Timestamp.fromDate(input.scheduledAt) : null
	const batch = writeBatch(db)
	batch.update(nightDoc(id), {
		title: input.title.trim(),
		description: input.description.trim(),
		scheduledAt,
		updatedAt: serverTimestamp(),
	})
	if (inviteCode) batch.update(inviteDoc(inviteCode), { title: input.title.trim(), scheduledAt })
	return batch.commit()
}

// ---- Invite links -------------------------------------------------------------------------------------------

const toInvite = (code: string, d: Record<string, unknown>): InviteInfo => ({
	code,
	nightId: String(d.nightId ?? ''),
	title: String(d.title ?? 'Movie night'),
	hostName: String(d.hostName ?? 'Someone'),
	hostUid: String(d.hostUid ?? ''),
	scheduledAt: d.scheduledAt instanceof Timestamp ? d.scheduledAt.toMillis() : null,
	expiresAt: d.expiresAt instanceof Timestamp ? d.expiresAt.toMillis() : 0,
	revoked: !!d.revoked,
})

/** The link's preview. Anyone with the code can read it, signed in or not; null if there's no such link. */
export const loadInvite = async (code: string): Promise<InviteInfo | null> => {
	const snap = await getDoc(inviteDoc(code))
	return snap.exists() ? toInvite(code, snap.data({ serverTimestamps: 'estimate' })) : null
}

/** Makes the night's invite link, turning off any older one in the same write. Host only. */
export const createInviteLink = async (night: Night, user: User, profile: Profile | null): Promise<string> => {
	try {
		return await writeInviteLink(night, user, profile, true)
	} catch (err) {
		// The old link's record may already be gone; making the new one also replaces it on the night.
		if (!night.inviteCode) throw err
		return writeInviteLink(night, user, profile, false)
	}
}

const writeInviteLink = async (night: Night, user: User, profile: Profile | null, revokeOld: boolean) => {
	const code = generateInviteCode()
	const batch = writeBatch(db)
	if (revokeOld && night.inviteCode) batch.update(inviteDoc(night.inviteCode), { revoked: true })
	batch.set(inviteDoc(code), {
		nightId: night.id,
		title: night.title,
		hostName: actorFrom(user, profile).name.slice(0, 50) || night.hostName,
		hostUid: user.uid,
		scheduledAt: night.scheduledAt,
		createdAt: serverTimestamp(),
		// Firestore can't add to a server timestamp, so this uses the local clock; the rules allow a day either side.
		expiresAt: Timestamp.fromMillis(Date.now() + INVITE_DAYS * 86_400_000),
		revoked: false,
	})
	batch.update(nightDoc(night.id), { inviteCode: code, updatedAt: serverTimestamp() })
	await batch.commit()
	return code
}

/** Turns the link off: it stops working at once. Host only. */
export const turnOffInviteLink = async (night: Night) => {
	if (!night.inviteCode) return
	const batch = writeBatch(db)
	batch.update(inviteDoc(night.inviteCode), { revoked: true })
	batch.update(nightDoc(night.id), { inviteCode: null, updatedAt: serverTimestamp() })
	await batch.commit()
}

/** Whether you're already in the night: members can read it, everyone else is refused. */
export const isMemberOf = async (nightId: string, uid: string) => {
	try {
		const snap = await getDoc(nightDoc(nightId))
		return snap.exists() && ((snap.data().members as string[]) ?? []).includes(uid)
	} catch {
		return false
	}
}

/**
 * Joins through an invite link: adds you to the night and records the link you used, in one write the rules
 * check against the link. Then lets the host know.
 */
export const joinWithInvite = async (invite: InviteInfo, user: User, profile: Profile | null) => {
	const batch = writeBatch(db)
	batch.set(joinDoc(invite.nightId, user.uid), { code: invite.code, joinedAt: serverTimestamp() })
	batch.update(nightDoc(invite.nightId), {
		members: arrayUnion(user.uid),
		invited: arrayRemove(user.uid),
		updatedAt: serverTimestamp(),
	})
	await batch.commit()
	await sendNotification(
		invite.hostUid,
		actorFrom(user, profile),
		{ type: 'night_joined', subject: invite.title, href: nightHref(invite.nightId) },
		`night_joined_${invite.nightId}_${user.uid}`,
	)
}

export type InviteResult = { ok: true; uid: string } | { ok: false; error: string }

/** Invites someone by username. They see the night and can join or decline; nothing changes until they answer. */
export const inviteToNight = async (
	night: Night,
	user: User,
	profile: Profile | null,
	username: string,
): Promise<InviteResult> => {
	const uid = await resolveUsername(username.replace(/^@/, ''))
	if (!uid) return { ok: false, error: 'No one has that username.' }
	if (night.members.includes(uid))
		return { ok: false, error: uid === user.uid ? 'You’re already in this movie night.' : 'They’re already in.' }
	if (night.invited.includes(uid)) return { ok: false, error: 'They’ve already been invited.' }
	if (night.members.length + night.invited.length >= NIGHT_MEMBERS_MAX)
		return { ok: false, error: `A movie night can have up to ${NIGHT_MEMBERS_MAX} people.` }
	await updateDoc(nightDoc(night.id), { invited: arrayUnion(uid), updatedAt: serverTimestamp() })
	await sendNotification(
		uid,
		actorFrom(user, profile),
		{ type: 'night_invite', subject: night.title, href: nightHref(night.id) },
		`night_invite_${night.id}`,
	)
	return { ok: true, uid }
}

export const cancelInvite = (id: string, uid: string) =>
	updateDoc(nightDoc(id), { invited: arrayRemove(uid), updatedAt: serverTimestamp() })

export const acceptInvite = (id: string, uid: string) =>
	updateDoc(nightDoc(id), { members: arrayUnion(uid), invited: arrayRemove(uid), updatedAt: serverTimestamp() })

export const declineInvite = (id: string, uid: string) =>
	updateDoc(nightDoc(id), { invited: arrayRemove(uid), updatedAt: serverTimestamp() })

export const leaveNight = async (id: string, uid: string) => {
	await deleteDoc(doc(votesRef(id), uid)).catch(() => undefined)
	await updateDoc(nightDoc(id), { members: arrayRemove(uid), updatedAt: serverTimestamp() })
}

export const removeMember = (id: string, uid: string) =>
	updateDoc(nightDoc(id), { members: arrayRemove(uid), updatedAt: serverTimestamp() })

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
export const castVote = (id: string, uid: string, tmdbId: string) =>
	setDoc(doc(votesRef(id), uid), { tmdbId, updatedAt: serverTimestamp() })
export const clearVote = (id: string, uid: string) => deleteDoc(doc(votesRef(id), uid))

/** Settles the movie and tells everyone else in the night. */
export const settlePick = async (night: Night, user: User, profile: Profile | null, movie: PickedMovie | null) => {
	await updateDoc(nightDoc(night.id), { picked: movie, updatedAt: serverTimestamp() })
	if (!movie) return
	const actor = actorFrom(user, profile)
	await Promise.all(
		night.members
			.filter(uid => uid !== user.uid)
			.map(uid =>
				sendNotification(uid, actor, { type: 'night_picked', subject: night.title, href: nightHref(night.id) }),
			),
	)
}

export const sendMessage = (id: string, user: User, profile: Profile | null, body: string) => {
	const actor = actorFrom(user, profile)
	return addDoc(messagesRef(id), {
		uid: user.uid,
		name: actor.name,
		photo: actor.photo,
		kind: 'text',
		body: body.trim().slice(0, MESSAGE_MAX),
		createdAt: serverTimestamp(),
	})
}

const mediaMessage = (user: User, profile: Profile | null) => {
	const actor = actorFrom(user, profile)
	return { uid: user.uid, name: actor.name, photo: actor.photo, body: '', createdAt: serverTimestamp() }
}

export const sendSticker = (id: string, user: User, profile: Profile | null, sticker: StickerMedia) =>
	addDoc(messagesRef(id), { ...mediaMessage(user, profile), kind: 'sticker', sticker })

export const sendGif = (id: string, user: User, profile: Profile | null, gif: GifMedia) =>
	addDoc(messagesRef(id), { ...mediaMessage(user, profile), kind: 'gif', gif })

/**
 * Saves the recording in nights/{id}/voice and the message pointing at it, in one batch: a voice note is either
 * fully sent or not at all. The audio is stored as Firestore bytes, so no file storage service is needed.
 */
export const sendVoiceNote = async (
	id: string,
	user: User,
	profile: Profile | null,
	note: { blob: Blob; duration: number; wave: number[]; mime: string },
) => {
	const bytes = new Uint8Array(await note.blob.arrayBuffer())
	if (bytes.byteLength > VOICE_MAX_BYTES) throw new Error('voice-too-large')
	const voiceDocRef = doc(voiceRef(id))
	const messageRef = doc(messagesRef(id))
	const voice: VoiceMedia = {
		voiceId: voiceDocRef.id,
		duration: Math.round(note.duration * 10) / 10,
		wave: note.wave,
		mime: note.mime,
	}
	const batch = writeBatch(db)
	batch.set(voiceDocRef, {
		uid: user.uid,
		mime: note.mime,
		data: Bytes.fromUint8Array(bytes),
		createdAt: serverTimestamp(),
	})
	batch.set(messageRef, { ...mediaMessage(user, profile), kind: 'voice', voice })
	await batch.commit()
}

/** The audio of a voice note, read when someone first presses play. */
export const loadVoiceNote = async (id: string, voiceId: string) => {
	const snap = await getDoc(doc(voiceRef(id), voiceId))
	if (!snap.exists()) throw new Error('voice-missing')
	const d = snap.data()
	const data = d.data as Bytes
	return new Blob([data.toUint8Array().slice().buffer as ArrayBuffer], { type: String(d.mime || 'audio/webm') })
}

/** Deletes a message, and its recording when it's a voice note. */
export const deleteMessage = (id: string, message: { id: string; voice?: VoiceMedia }) => {
	const batch = writeBatch(db)
	batch.delete(doc(messagesRef(id), message.id))
	if (message.voice?.voiceId) batch.delete(doc(voiceRef(id), message.voice.voiceId))
	return batch.commit()
}

/** Deletes the night with its shortlist, votes, chat, screening and invite link. Host only. */
export const deleteNight = async (id: string, inviteCode?: string | null) => {
	if (inviteCode) await deleteDoc(inviteDoc(inviteCode)).catch(() => undefined)
	const parts = await Promise.all([
		getDocs(picksRef(id)),
		getDocs(votesRef(id)),
		getDocs(messagesRef(id)),
		getDocs(collection(db, 'nights', id, 'viewers')),
		getDocs(collection(db, 'nights', id, 'live')),
		getDocs(collection(db, 'nights', id, 'afk')),
		getDocs(collection(db, 'nights', id, 'joins')),
	])
	// Voice recordings are found through their messages, so deleting doesn't download every recording first.
	const voiceIds = parts[2].docs.map(d => d.data().voice?.voiceId).filter((v): v is string => typeof v === 'string')
	const refs = [...parts.flatMap(p => p.docs.map(d => d.ref)), ...voiceIds.map(v => doc(voiceRef(id), v))]
	for (let i = 0; i < refs.length; i += 450) {
		const batch = writeBatch(db)
		refs.slice(i, i + 450).forEach(r => batch.delete(r))
		await batch.commit()
	}
	await deleteDoc(nightDoc(id))
}
