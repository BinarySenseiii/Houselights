import { Timestamp } from 'firebase/firestore'

export const NOTIFICATION_TYPES = [
	'review_like',
	'review_helpful',
	'review_reply',
	'reply_reply',
	'collection_invite',
	'collection_item',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

/** The three switches in Settings. Each notification type belongs to one of them. */
export type NotifyPreference = 'likes' | 'replies' | 'collections'
export type NotifyPreferences = Record<NotifyPreference, boolean>
export const DEFAULT_NOTIFY: NotifyPreferences = { likes: true, replies: true, collections: true }

export const PREFERENCE_FOR: Record<NotificationType, NotifyPreference> = {
	review_like: 'likes',
	review_helpful: 'likes',
	review_reply: 'replies',
	reply_reply: 'replies',
	collection_invite: 'collections',
	collection_item: 'collections',
}

export const PREFERENCE_LABELS: Record<NotifyPreference, { label: string; description: string }> = {
	likes: { label: 'Likes and helpful votes', description: 'When someone likes your review or marks it helpful.' },
	replies: { label: 'Replies', description: 'When someone replies to your review or to your reply.' },
	collections: {
		label: 'Collections',
		description: 'When you’re added to a collection, or a movie is added to one you share.',
	},
}

/** users/{uid}/notifications/{id}. Written by the person who caused it; read and cleared by the recipient. */
export interface AppNotification {
	id: string
	type: NotificationType
	actorUid: string
	actorName: string
	actorPhoto: string
	/** Movie or collection title the notification is about. */
	subject: string
	href: string
	read: boolean
	createdAt: Timestamp | null
}

export type NotificationInput = Pick<AppNotification, 'type' | 'subject' | 'href'>

/** The sentence shown in the notification list, after the actor's name. */
export const notificationText = (type: NotificationType, subject: string) => {
	switch (type) {
		case 'review_like':
			return `liked your review of ${subject}`
		case 'review_helpful':
			return `found your review of ${subject} helpful`
		case 'review_reply':
			return `replied to your review of ${subject}`
		case 'reply_reply':
			return `replied to you on ${subject}`
		case 'collection_invite':
			return `added you as a collaborator on “${subject}”`
		case 'collection_item':
			return `added a movie to “${subject}”`
	}
}

export const normalisePreferences = (value: unknown): NotifyPreferences => {
	const raw = (value && typeof value === 'object' ? value : {}) as Partial<Record<NotifyPreference, unknown>>
	return {
		likes: raw.likes !== false,
		replies: raw.replies !== false,
		collections: raw.collections !== false,
	}
}
