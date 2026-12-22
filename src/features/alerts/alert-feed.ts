import { deadlineOf, hasVoted, type AfkVote } from '@/features/movie-night/afk'
import { messagePreview, type MessageLike } from '@/features/movie-night/chat-media'
import { nightHref } from '@/features/movie-night/logic'
import { isNightNotification, notificationText, type NotificationType } from '@/features/notifications/notification'
import { chatAlertText, isFresh, type AlertKind } from './logic'

export interface AlertInput {
	id: string
	kind: AlertKind
	title: string
	body: string
	href: string
	icon?: string
}

export interface FeedNotification {
	id: string
	type: string
	actorName?: string
	actorPhoto?: string
	subject?: string
	href?: string
	createdAt: number | null
}

export interface FeedMessage extends MessageLike {
	id: string
	uid: string
	name?: string
	photo?: string
	createdAt: number | null
}

export interface FeedNight {
	id: string
	title: string
	createdAt: unknown
	updatedAt: unknown
}

export interface AlertSource<T> {
	snapshot: (added: T[]) => AlertInput[]
}

export const CHAT_NIGHTS = 10

const firstIgnored = <T>(toAlerts: (added: T[]) => AlertInput[]): AlertSource<T> => {
	let seen = false
	return {
		snapshot(added) {
			if (!seen) {
				seen = true
				return []
			}
			return toAlerts(added)
		},
	}
}

const millisOf = (t: unknown) =>
	t && typeof t === 'object' && 'toMillis' in t && typeof t.toMillis === 'function' ? (t.toMillis() as number) : 0

export function nightsToWatch(nights: FeedNight[], max = CHAT_NIGHTS) {
	return nights
		.filter(n => n.createdAt !== null)
		.sort((a, b) => millisOf(b.updatedAt) - millisOf(a.updatedAt))
		.slice(0, max)
		.map(n => ({ id: n.id, title: n.title }))
}

export function createAlertFeed(uid: string, now: () => number = Date.now) {
	return {
		notifications: (): AlertSource<FeedNotification> =>
			firstIgnored(added =>
				added
					.filter(n => isNightNotification(n) && isFresh(n.createdAt, now()))
					.map(n => ({
						id: `n:${n.id}`,
						kind: 'notification',
						title: n.actorName || 'Someone',
						body: notificationText(n.type as NotificationType, n.subject ?? ''),
						href: n.href || '/',
						icon: n.actorPhoto,
					})),
			),

		chat: (night: { id: string; title: string }): AlertSource<FeedMessage> =>
			firstIgnored(added =>
				added
					.filter(m => m.uid !== uid && isFresh(m.createdAt, now()))
					.map(m => ({
						id: `m:${night.id}:${m.id}`,
						kind: 'chat',
						...chatAlertText(m.name || 'Someone', night.title, messagePreview(m)),
						href: nightHref(night.id),
						icon: m.photo,
					})),
			),

		afk(nightId: string, vote: AfkVote | null, serverNow: number): AlertInput | null {
			if (!vote || vote.status !== 'open' || vote.startedBy === uid) return null
			if (!vote.eligible.includes(uid) || hasVoted(vote, uid) || serverNow > deadlineOf(vote)) return null
			return {
				id: `afk:${nightId}:${vote.startedBy}:${vote.startedAt}`,
				kind: 'afk',
				title: `${vote.startedByName} is going AFK`,
				body: 'Vote now: pause the film for them?',
				href: `/nights/${nightId}/screening`,
			}
		},
	}
}

export type AlertFeed = ReturnType<typeof createAlertFeed>
