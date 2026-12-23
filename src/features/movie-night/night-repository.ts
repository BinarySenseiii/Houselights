import { sendNotification, type Actor } from '@/features/notifications/notification-repository'
import { resolveUsername } from '@/features/profile/profile-repository'
import { db } from '@/lib/firebase'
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
	type Firestore,
} from 'firebase/firestore'
import { type GifMedia, type MessageKind, type StickerMedia, VOICE_MAX_BYTES, type VoiceMedia } from './chat-media'
import { INVITE_DAYS, type InviteInfo, generateInviteCode } from './invite'
import { MESSAGE_MAX, nightHref } from './logic'
import { inviteProblem } from './night-roles'

export type { Actor as Me }

export interface PickedMovie {
	tmdbId: string
	title: string
	year: number | null
	poster: string
}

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
	kind?: MessageKind
	body: string
	sticker?: StickerMedia
	gif?: GifMedia
	voice?: VoiceMedia
	createdAt: Timestamp | null
}

export interface NightDetails {
	title: string
	description: string
	scheduledAt: Date | null
}

export interface VoiceRecording {
	blob: Blob
	duration: number
	wave: number[]
	mime: string
}

export type InviteResult = { ok: true; uid: string } | { ok: false; error: string }

export const nightsRef = (fs: Firestore = db) => collection(fs, 'nights')
export const nightDoc = (id: string, fs: Firestore = db) => doc(fs, 'nights', id)
export const picksRef = (id: string, fs: Firestore = db) => collection(fs, 'nights', id, 'picks')
export const votesRef = (id: string, fs: Firestore = db) => collection(fs, 'nights', id, 'votes')
export const messagesRef = (id: string, fs: Firestore = db) => collection(fs, 'nights', id, 'messages')
export const voiceRef = (id: string, fs: Firestore = db) => collection(fs, 'nights', id, 'voice')
export const inviteDoc = (code: string, fs: Firestore = db) => doc(fs, 'nightInvites', code)
const joinDoc = (id: string, uid: string, fs: Firestore) => doc(fs, 'nights', id, 'joins', uid)

const NIGHT_PARTS = [
	'picks',
	'votes',
	'messages',
	'viewers',
	'live',
	'afk',
	'joins',
	'games',
	'reactions',
	'presence',
	'host',
] as const
const BATCH_LIMIT = 450
const DAY_MS = 86_400_000

export const myNightsQuery = (uid: string) => query(nightsRef(), where('members', 'array-contains', uid), limit(100))
export const myInvitesQuery = (uid: string) => query(nightsRef(), where('invited', 'array-contains', uid), limit(50))
export const messagesQuery = (id: string) => query(messagesRef(id), orderBy('createdAt', 'asc'), limit(300))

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

const scheduled = (date: Date | null) => (date ? Timestamp.fromDate(date) : null)

export const createNight = async (me: Actor, details: NightDetails, fs: Firestore = db) => {
	const ref = await addDoc(nightsRef(fs), {
		hostUid: me.uid,
		hostName: me.name,
		title: details.title.trim(),
		description: details.description.trim(),
		scheduledAt: scheduled(details.scheduledAt),
		members: [me.uid],
		invited: [],
		picked: null,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp(),
	})
	return ref.id
}

export const loadInvite = async (code: string, fs: Firestore = db): Promise<InviteInfo | null> => {
	const snap = await getDoc(inviteDoc(code, fs))
	return snap.exists() ? toInvite(code, snap.data({ serverTimestamps: 'estimate' })) : null
}

export const isMemberOf = async (nightId: string, uid: string, fs: Firestore = db) => {
	try {
		const snap = await getDoc(nightDoc(nightId, fs))
		return snap.exists() && ((snap.data().members as string[]) ?? []).includes(uid)
	} catch {
		return false
	}
}

export const joinWithInvite = async (invite: InviteInfo, me: Actor, fs: Firestore = db) => {
	const batch = writeBatch(fs)
	batch.set(joinDoc(invite.nightId, me.uid, fs), { code: invite.code, joinedAt: serverTimestamp() })
	batch.update(nightDoc(invite.nightId, fs), {
		members: arrayUnion(me.uid),
		invited: arrayRemove(me.uid),
		updatedAt: serverTimestamp(),
	})
	await batch.commit()
	await sendNotification(
		invite.hostUid,
		me,
		{ type: 'night_joined', subject: invite.title, href: nightHref(invite.nightId) },
		`night_joined_${invite.nightId}_${me.uid}`,
		fs,
	)
}

export const loadVoiceNote = async (nightId: string, voiceId: string, fs: Firestore = db) => {
	const snap = await getDoc(doc(voiceRef(nightId, fs), voiceId))
	if (!snap.exists()) throw new Error('voice-missing')
	const d = snap.data()
	const data = d.data as Bytes
	return new Blob([data.toUint8Array().slice().buffer as ArrayBuffer], { type: String(d.mime || 'audio/webm') })
}

export function nightActions(night: Night, me: Actor, fs: Firestore = db) {
	const id = night.id
	const nightRef = nightDoc(id, fs)
	const touch = { updatedAt: serverTimestamp() }
	const author = () => ({ uid: me.uid, name: me.name, photo: me.photo, createdAt: serverTimestamp() })
	const tell = (uid: string, type: 'night_invite' | 'night_picked', key?: string) =>
		sendNotification(uid, me, { type, subject: night.title, href: nightHref(id) }, key, fs)

	const writeLink = async (revokeOld: boolean) => {
		const code = generateInviteCode()
		const batch = writeBatch(fs)
		if (revokeOld && night.inviteCode) batch.update(inviteDoc(night.inviteCode, fs), { revoked: true })
		batch.set(inviteDoc(code, fs), {
			nightId: id,
			title: night.title,
			hostName: me.name || night.hostName,
			hostUid: me.uid,
			scheduledAt: night.scheduledAt,
			createdAt: serverTimestamp(),
			expiresAt: Timestamp.fromMillis(Date.now() + INVITE_DAYS * DAY_MS),
			revoked: false,
		})
		batch.update(nightRef, { inviteCode: code, ...touch })
		await batch.commit()
		return code
	}

	return {
		details: {
			async update(details: NightDetails) {
				const batch = writeBatch(fs)
				const scheduledAt = scheduled(details.scheduledAt)
				batch.update(nightRef, {
					title: details.title.trim(),
					description: details.description.trim(),
					scheduledAt,
					...touch,
				})
				if (night.inviteCode)
					batch.update(inviteDoc(night.inviteCode, fs), { title: details.title.trim(), scheduledAt })
				await batch.commit()
			},

			async delete() {
				if (night.inviteCode) await deleteDoc(inviteDoc(night.inviteCode, fs)).catch(() => undefined)
				const parts = await Promise.all(NIGHT_PARTS.map(part => getDocs(collection(fs, 'nights', id, part))))
				const messages = parts[NIGHT_PARTS.indexOf('messages')]
				const voiceIds = messages.docs
					.map(d => d.data().voice?.voiceId)
					.filter((v): v is string => typeof v === 'string')
				const refs = [...parts.flatMap(p => p.docs.map(d => d.ref)), ...voiceIds.map(v => doc(voiceRef(id, fs), v))]
				for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
					const batch = writeBatch(fs)
					refs.slice(i, i + BATCH_LIMIT).forEach(r => batch.delete(r))
					await batch.commit()
				}
				await deleteDoc(nightRef)
			},
		},

		guests: {
			async invite(username: string): Promise<InviteResult> {
				const uid = await resolveUsername(username.replace(/^@/, ''), fs)
				if (!uid) return { ok: false, error: 'No one has that username.' }
				const problem = inviteProblem(night, uid, me.uid)
				if (problem) return { ok: false, error: problem }
				await updateDoc(nightRef, { invited: arrayUnion(uid), ...touch })
				await tell(uid, 'night_invite', `night_invite_${id}`)
				return { ok: true, uid }
			},
			cancel: (uid: string) => updateDoc(nightRef, { invited: arrayRemove(uid), ...touch }),
			remove: (uid: string) => updateDoc(nightRef, { members: arrayRemove(uid), ...touch }),
			accept: () => updateDoc(nightRef, { members: arrayUnion(me.uid), invited: arrayRemove(me.uid), ...touch }),
			decline: () => updateDoc(nightRef, { invited: arrayRemove(me.uid), ...touch }),
			async leave() {
				await deleteDoc(doc(votesRef(id, fs), me.uid)).catch(() => undefined)
				await updateDoc(nightRef, { members: arrayRemove(me.uid), ...touch })
			},
		},

		link: {
			async create() {
				try {
					return await writeLink(true)
				} catch (err) {
					if (!night.inviteCode) throw err
					return writeLink(false)
				}
			},
			async turnOff() {
				if (!night.inviteCode) return
				const batch = writeBatch(fs)
				batch.update(inviteDoc(night.inviteCode, fs), { revoked: true })
				batch.update(nightRef, { inviteCode: null, ...touch })
				await batch.commit()
			},
		},

		picks: {
			add: (movie: PickedMovie) =>
				setDoc(doc(picksRef(id, fs), movie.tmdbId), {
					tmdbId: movie.tmdbId,
					title: movie.title.slice(0, 300),
					year: movie.year,
					poster: movie.poster,
					addedBy: me.uid,
					addedByName: me.name,
					addedAt: serverTimestamp(),
				}),
			remove: (tmdbId: string) => deleteDoc(doc(picksRef(id, fs), tmdbId)),
			vote: (tmdbId: string) => setDoc(doc(votesRef(id, fs), me.uid), { tmdbId, ...touch }),
			clearVote: () => deleteDoc(doc(votesRef(id, fs), me.uid)),
			async settle(movie: PickedMovie | null) {
				await updateDoc(nightRef, { picked: movie, ...touch })
				if (movie) await Promise.all(night.members.map(uid => tell(uid, 'night_picked')))
			},
		},

		chat: {
			text: (body: string) =>
				addDoc(messagesRef(id, fs), { ...author(), kind: 'text', body: body.trim().slice(0, MESSAGE_MAX) }),
			sticker: (sticker: StickerMedia) =>
				addDoc(messagesRef(id, fs), { ...author(), body: '', kind: 'sticker', sticker }),
			gif: (gif: GifMedia) => addDoc(messagesRef(id, fs), { ...author(), body: '', kind: 'gif', gif }),
			async voice(note: VoiceRecording) {
				const bytes = new Uint8Array(await note.blob.arrayBuffer())
				if (bytes.byteLength > VOICE_MAX_BYTES) throw new Error('voice-too-large')
				const voiceDoc = doc(voiceRef(id, fs))
				const voice: VoiceMedia = {
					voiceId: voiceDoc.id,
					duration: Math.round(note.duration * 10) / 10,
					wave: note.wave,
					mime: note.mime,
				}
				const batch = writeBatch(fs)
				batch.set(voiceDoc, {
					uid: me.uid,
					mime: note.mime,
					data: Bytes.fromUint8Array(bytes),
					createdAt: serverTimestamp(),
				})
				batch.set(doc(messagesRef(id, fs)), { ...author(), body: '', kind: 'voice', voice })
				await batch.commit()
			},
			async remove(message: { id: string; voice?: VoiceMedia }) {
				const batch = writeBatch(fs)
				batch.delete(doc(messagesRef(id, fs), message.id))
				if (message.voice?.voiceId) batch.delete(doc(voiceRef(id, fs), message.voice.voiceId))
				await batch.commit()
			},
		},
	}
}

export type NightActions = ReturnType<typeof nightActions>
