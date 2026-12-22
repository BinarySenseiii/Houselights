import { type Timestamp } from 'firebase/firestore'

export const NOTIFICATION_TYPES = [
	'review_like',
	'review_helpful',
	'review_reply',
	'reply_reply',
	'collection_invite',
	'collection_item',
	'follow',
	'mention',
	'discussion_comment',
	'night_invite',
	'night_picked',
	'night_joined',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

/** Houselights shows movie-night notifications only; the account may also have older ones from ReelRiot. */
export const NIGHT_NOTIFICATION_TYPES: NotificationType[] = ['night_invite', 'night_picked', 'night_joined']
export const isNightNotification = (n: { type: string }) => (NIGHT_NOTIFICATION_TYPES as string[]).includes(n.type)

/** The three switches in Settings. Each notification type belongs to one of them. */
export type NotifyPreference = 'likes' | 'replies' | 'collections' | 'follows' | 'mentions' | 'nights'
export type NotifyPreferences = Record<NotifyPreference, boolean>
export const DEFAULT_NOTIFY: NotifyPreferences = {
	likes: true,
	replies: true,
	collections: true,
	follows: true,
	mentions: true,
	nights: true,
}

export const PREFERENCE_FOR: Record<NotificationType, NotifyPreference> = {
	review_like: 'likes',
	review_helpful: 'likes',
	review_reply: 'replies',
	reply_reply: 'replies',
	collection_invite: 'collections',
	collection_item: 'collections',
	follow: 'follows',
	mention: 'mentions',
	discussion_comment: 'replies',
	night_invite: 'nights',
	night_picked: 'nights',
	night_joined: 'nights',
}

export const PREFERENCE_LABELS: Record<NotifyPreference, { label: string; description: string }> = {
	likes: { label: 'Likes and helpful votes', description: 'When someone likes your review or marks it helpful.' },
	replies: { label: 'Replies', description: 'When someone replies to your review, your reply or your discussion.' },
	collections: {
		label: 'Collections',
		description: 'When you’re added to a collection, or a movie is added to one you share.',
	},
	follows: { label: 'New followers', description: 'When someone starts following you.' },
	mentions: { label: 'Mentions', description: 'When someone @mentions you in a discussion or reply.' },
	nights: { label: 'Movie nights', description: 'When you’re invited to a movie night, or its movie is picked.' },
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
		case 'follow':
			return 'started following you'
		case 'mention':
			return `mentioned you in ${subject}`
		case 'discussion_comment':
			return `commented on “${subject}”`
		case 'night_invite':
			return `invited you to “${subject}”`
		case 'night_picked':
			return `picked the movie for “${subject}”`
		case 'night_joined':
			return `joined “${subject}” with your invite link`
	}
}

export const normalisePreferences = (value: unknown): NotifyPreferences => {
	const raw = (value && typeof value === 'object' ? value : {}) as Partial<Record<NotifyPreference, unknown>>
	return {
		likes: raw.likes !== false,
		replies: raw.replies !== false,
		collections: raw.collections !== false,
		follows: raw.follows !== false,
		mentions: raw.mentions !== false,
		nights: raw.nights !== false,
	}
}
