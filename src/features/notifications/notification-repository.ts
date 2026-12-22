import { accountDoc } from '@/features/profile/profile-repository'
import { db } from '@/lib/firebase'
import { type User } from 'firebase/auth'
import {
	collection,
	doc,
	limit,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	updateDoc,
	writeBatch,
} from 'firebase/firestore'
import { type AppNotification, type NotificationInput, type NotifyPreferences } from './notification'

export const notificationsCollection = (uid: string) => collection(db, 'users', uid, 'notifications')
export const notificationsQuery = (uid: string) =>
	query(notificationsCollection(uid), orderBy('createdAt', 'desc'), limit(30))

interface Actor {
	uid: string
	name: string
	photo: string
}

export const actorFrom = (user: User, profile: { displayName?: string; photoURL?: string } | null): Actor => ({
	uid: user.uid,
	name: (profile?.displayName || user.displayName || 'Someone').slice(0, 50),
	photo: profile?.photoURL || user.photoURL || '',
})

/**
 * Sends a notification. It is best-effort: security rules refuse it when the recipient has turned that
 * kind off (or it was already sent once, for ids that are fixed), and that refusal is expected, so it is
 * never shown as an error. `key` makes repeat actions, such as like, unlike, like, notify only once.
 */
export const sendNotification = async (recipientUid: string, actor: Actor, input: NotificationInput, key?: string) => {
	if (!recipientUid || recipientUid === actor.uid) return
	const ref = key ? doc(notificationsCollection(recipientUid), key) : doc(notificationsCollection(recipientUid))
	try {
		await setDoc(ref, {
			type: input.type,
			actorUid: actor.uid,
			actorName: actor.name,
			actorPhoto: actor.photo,
			subject: input.subject.slice(0, 200),
			href: input.href,
			read: false,
			createdAt: serverTimestamp(),
		})
	} catch {
		// Turned off by the recipient, or already sent. Nothing for the sender to do.
	}
}

export const markNotificationRead = (uid: string, id: string) =>
	updateDoc(doc(notificationsCollection(uid), id), { read: true })

export const markAllRead = async (uid: string, notifications: AppNotification[]) => {
	const unread = notifications.filter(n => !n.read)
	if (!unread.length) return
	const batch = writeBatch(db)
	unread.forEach(n => batch.update(doc(notificationsCollection(uid), n.id), { read: true }))
	await batch.commit()
}

export const clearNotifications = async (uid: string, notifications: AppNotification[]) => {
	if (!notifications.length) return
	const batch = writeBatch(db)
	notifications.forEach(n => batch.delete(doc(notificationsCollection(uid), n.id)))
	await batch.commit()
}

export const saveNotifyPreferences = (uid: string, notify: NotifyPreferences) => updateDoc(accountDoc(uid), { notify })
