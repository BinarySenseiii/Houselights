import { type Timestamp } from 'firebase/firestore'

export const NOTIFICATION_TYPES = ['night_invite', 'night_picked', 'night_joined'] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const isNightNotification = (n: { type: string }) => (NOTIFICATION_TYPES as readonly string[]).includes(n.type)

export interface NotifyPreferences {
	nights: boolean
}
export const DEFAULT_NOTIFY: NotifyPreferences = { nights: true }

export interface AppNotification {
	id: string
	type: NotificationType
	actorUid: string
	actorName: string
	actorPhoto: string
	subject: string
	href: string
	read: boolean
	createdAt: Timestamp | null
}

export type NotificationInput = Pick<AppNotification, 'type' | 'subject' | 'href'>

export const notificationText = (type: NotificationType, subject: string) => {
	switch (type) {
		case 'night_invite':
			return `invited you to “${subject}”`
		case 'night_picked':
			return `picked the movie for “${subject}”`
		case 'night_joined':
			return `joined “${subject}” with your invite link`
	}
}

export const normalisePreferences = (value: unknown): NotifyPreferences => {
	const raw = (value && typeof value === 'object' ? value : {}) as { nights?: unknown }
	return { nights: raw.nights !== false }
}
