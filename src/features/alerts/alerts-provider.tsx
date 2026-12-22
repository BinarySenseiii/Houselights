'use client'

import { useAuth } from '@/features/auth/auth-provider'
import { messagePreview } from '@/features/movie-night/chat-media'
import { messagesRef, nightHref } from '@/features/movie-night/night-repository'
import { useMyNights } from '@/features/movie-night/use-nights'
import { notificationsQuery } from '@/features/notifications/notification-repository'
import { isNightNotification, notificationText } from '@/features/notifications/notification'
import { Timestamp, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { usePathname } from 'next/navigation'
import { Suspense, createContext, use, useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { toast } from 'sonner'
import { usePageTransition } from '@/components/layout/page-transition'
import { UserAvatar } from '@/components/user/user-avatar'
import { desktopPermission, showDesktopNotification } from './desktop'
import { type AlertKind, chatAlertText, claimOnce, isFresh, planAlert } from './logic'
import { getAlertPrefs } from './prefs'
import { type Chime, playChime, unlockAudioOnInteraction } from './sound'

export interface AlertInput {
	/** Stable id for the thing being announced, so it alerts once however many times it's seen. */
	id: string
	kind: AlertKind
	title: string
	body: string
	href: string
	icon?: string
}

const AlertsContext = createContext<{ alert: (input: AlertInput) => void }>({ alert: () => undefined })
export const useAlerts = () => use(AlertsContext)

const CHIME: Record<AlertKind, Chime> = { notification: 'notify', chat: 'chat', afk: 'afk' }
// At most this many movie nights are watched for new chat messages: the most recently active ones.
const CHAT_NIGHTS = 10

// ---- Which tab is in front ---------------------------------------------------------------------------------
// The tab the person is looking at handles alerts; it notes itself here so hidden tabs stay quiet.
const VISIBLE_KEY = 'hl-visible-tab'
const VISIBLE_STALE_MS = 90_000
const tabId = typeof window === 'undefined' ? '' : Math.random().toString(36).slice(2)

/** In front: the tab is showing and its window has focus (not just uncovered behind another app). */
const inFront = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus()

const markTab = (path: string) => {
	try {
		if (inFront()) window.localStorage.setItem(VISIBLE_KEY, JSON.stringify({ id: tabId, path, at: Date.now() }))
		else if (JSON.parse(window.localStorage.getItem(VISIBLE_KEY) || '{}').id === tabId)
			window.localStorage.removeItem(VISIBLE_KEY)
	} catch {
		// Storage blocked: each tab decides alone.
	}
}

const otherTabInFront = () => {
	try {
		const entry = JSON.parse(window.localStorage.getItem(VISIBLE_KEY) || 'null')
		return !!entry && entry.id !== tabId && Date.now() - entry.at < VISIBLE_STALE_MS
	} catch {
		return false
	}
}

const millis = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : null)

const AlertToast = ({
	title,
	body,
	icon,
	onOpen,
}: {
	title: string
	body: string
	icon?: string
	onOpen: () => void
}) => (
	<button
		type="button"
		onClick={onOpen}
		className="flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-lg border bg-popover p-3 text-left text-popover-foreground shadow-lg"
		aria-label={`${title}: ${body}. Open`}
	>
		<UserAvatar name={title} photo={icon} size="sm" className="mt-0.5" />
		<span className="min-w-0">
			<span className="line-clamp-1 text-sm font-semibold">{title}</span>
			<span className="line-clamp-2 text-xs text-muted-foreground">{body}</span>
		</span>
	</button>
)

/**
 * Chimes, in-app toasts and desktop notifications for new notifications, chat messages in your movie nights,
 * and AFK votes (sent in by the screening room through useAlerts). Everything is free and browser-native.
 */
export function AlertsProvider({ children }: { children: ReactNode }) {
	const { navigate } = usePageTransition()
	const { user } = useAuth()
	const { nights } = useMyNights()

	useEffect(() => unlockAudioOnInteraction(), [])

	// Keep track of which tab is in front.
	useEffect(() => {
		const update = () => markTab(window.location.pathname)
		update()
		const events = ['visibilitychange', 'focus', 'blur', 'pagehide'] as const
		events.forEach(e => (e === 'visibilitychange' ? document : window).addEventListener(e, update))
		const t = setInterval(update, 30_000)
		return () => {
			events.forEach(e => (e === 'visibilitychange' ? document : window).removeEventListener(e, update))
			clearInterval(t)
			markTab('')
		}
	}, [])

	const alert = useCallback(
		(input: AlertInput) => {
			const visible = inFront()
			const plan = planAlert(input.kind, input.href, {
				path: window.location.pathname,
				visible,
				otherTabVisible: !visible && otherTabInFront(),
				prefs: getAlertPrefs(),
				permission: desktopPermission(),
			})
			if (!plan.sound && !plan.desktop && !plan.toast) return
			if (!claimOnce(input.id, window.localStorage)) return
			const open = () => navigate(input.href)
			if (plan.sound) playChime(CHIME[input.kind])
			if (plan.desktop)
				showDesktopNotification({
					title: input.title,
					body: input.body,
					tag: input.id,
					icon: input.icon,
					onClick: open,
				})
			if (plan.toast)
				toast.custom(
					id => (
						<AlertToast
							title={input.title}
							body={input.body}
							icon={input.icon}
							onOpen={() => {
								toast.dismiss(id)
								open()
							}}
						/>
					),
					{ id: input.id, duration: 5000 },
				)
		},
		[navigate],
	)

	// New notifications under the bell.
	useEffect(() => {
		if (!user) return
		let first = true
		return onSnapshot(
			notificationsQuery(user.uid),
			snap => {
				if (first) {
					// What was already there when the app opened isn't news.
					first = false
					return
				}
				for (const change of snap.docChanges()) {
					if (change.type !== 'added') continue
					const n = change.doc.data({ serverTimestamps: 'estimate' })
					if (!isNightNotification({ type: String(n.type) })) continue
					if (!isFresh(millis(n.createdAt), Date.now())) continue
					alert({
						id: `n:${change.doc.id}`,
						kind: 'notification',
						title: n.actorName || 'Someone',
						body: notificationText(n.type, n.subject ?? ''),
						href: n.href || '/',
						icon: n.actorPhoto,
					})
				}
			},
			err => console.error('Could not listen for notifications', err),
		)
	}, [user, alert])

	// New chat messages in your most recently active movie nights. A night you've only just created has no
	// server timestamp yet and isn't on the server, so its chat can't be read until it is.
	const watched = useMemo(
		() =>
			nights
				.filter(n => n.createdAt !== null)
				.sort((a, b) => (millis(b.updatedAt) ?? 0) - (millis(a.updatedAt) ?? 0))
				.slice(0, CHAT_NIGHTS)
				.map(n => ({ id: n.id, title: n.title })),
		[nights],
	)
	const watchedKey = watched.map(n => `${n.id}:${n.title}`).join('|')
	useEffect(() => {
		if (!user || !watched.length) return
		const stops = watched.map(night => {
			let first = true
			return onSnapshot(
				query(messagesRef(night.id), orderBy('createdAt', 'desc'), limit(1)),
				snap => {
					if (first) {
						first = false
						return
					}
					for (const change of snap.docChanges()) {
						if (change.type !== 'added') continue
						const m = change.doc.data({ serverTimestamps: 'estimate' })
						if (m.uid === user.uid || !isFresh(millis(m.createdAt), Date.now())) continue
						const text = chatAlertText(m.name || 'Someone', night.title, messagePreview(m))
						alert({
							id: `m:${night.id}:${change.doc.id}`,
							kind: 'chat',
							...text,
							href: nightHref(night.id),
							icon: m.photo,
						})
					}
				},
				err => console.error('Could not listen for chat', err),
			)
		})
		return () => stops.forEach(stop => stop())
		// watchedKey stands in for the list, which is rebuilt on every render.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [user, watchedKey, alert])

	// Development only: lets an alert be sent from the console to check sounds and notifications end to end.
	useEffect(() => {
		if (process.env.NODE_ENV === 'production') return
		const w = window as unknown as { __hlAlert?: typeof alert }
		w.__hlAlert = alert
		return () => {
			delete w.__hlAlert
		}
	}, [alert])

	const value = useMemo(() => ({ alert }), [alert])
	return (
		<AlertsContext value={value}>
			{children}
			<Suspense>
				<TabMarker />
			</Suspense>
		</AlertsContext>
	)
}

/** Notes this tab's new address after each navigation, so other tabs know what it's showing. */
function TabMarker() {
	const pathname = usePathname()
	useEffect(() => markTab(pathname), [pathname])
	return null
}
