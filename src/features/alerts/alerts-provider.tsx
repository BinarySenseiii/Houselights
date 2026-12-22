'use client'

import { useAuth } from '@/features/auth/auth-provider'
import { type AfkVote } from '@/features/movie-night/afk'
import { messagesRef } from '@/features/movie-night/night-repository'
import { useMyNights } from '@/features/movie-night/use-nights'
import { notificationsQuery } from '@/features/notifications/notification-repository'
import { Timestamp, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { usePathname } from 'next/navigation'
import { Suspense, createContext, use, useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { toast } from 'sonner'
import { usePageTransition } from '@/components/layout/page-transition'
import { UserAvatar } from '@/components/user/user-avatar'
import { desktopPermission, showDesktopNotification } from './desktop'
import { createAlertFeed, nightsToWatch, type AlertInput } from './alert-feed'
import { type AlertKind, claimOnce, planAlert } from './logic'
import { getAlertPrefs } from './prefs'
import { type Chime, playChime, unlockAudioOnInteraction } from './sound'

interface AlertsApi {
	alert: (input: AlertInput) => void
	afk: (nightId: string, vote: AfkVote | null, serverNow: number) => void
}

const AlertsContext = createContext<AlertsApi>({ alert: () => undefined, afk: () => undefined })
export type { AlertInput }
export const useAlerts = () => use(AlertsContext)

const CHIME: Record<AlertKind, Chime> = { notification: 'notify', chat: 'chat', afk: 'afk' }

const VISIBLE_KEY = 'hl-visible-tab'
const VISIBLE_STALE_MS = 90_000
const tabId = typeof window === 'undefined' ? '' : Math.random().toString(36).slice(2)

const inFront = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus()

const markTab = (path: string) => {
	try {
		if (inFront()) window.localStorage.setItem(VISIBLE_KEY, JSON.stringify({ id: tabId, path, at: Date.now() }))
		else if (JSON.parse(window.localStorage.getItem(VISIBLE_KEY) || '{}').id === tabId)
			window.localStorage.removeItem(VISIBLE_KEY)
	} catch {}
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

export function AlertsProvider({ children }: { children: ReactNode }) {
	const { navigate } = usePageTransition()
	const { user } = useAuth()
	const { nights } = useMyNights()

	useEffect(() => unlockAudioOnInteraction(), [])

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

	const feed = useMemo(() => (user ? createAlertFeed(user.uid) : null), [user])

	useEffect(() => {
		if (!user || !feed) return
		const source = feed.notifications()
		return onSnapshot(
			notificationsQuery(user.uid),
			snap =>
				source
					.snapshot(
						snap
							.docChanges()
							.filter(c => c.type === 'added')
							.map(c => {
								const n = c.doc.data({ serverTimestamps: 'estimate' })
								return {
									id: c.doc.id,
									type: String(n.type),
									actorName: n.actorName,
									actorPhoto: n.actorPhoto,
									subject: n.subject,
									href: n.href,
									createdAt: millis(n.createdAt),
								}
							}),
					)
					.forEach(alert),
			err => console.error('Could not listen for notifications', err),
		)
	}, [user, feed, alert])

	const watchedKey = useMemo(() => JSON.stringify(nightsToWatch(nights)), [nights])
	useEffect(() => {
		const watched: { id: string; title: string }[] = JSON.parse(watchedKey)
		if (!feed || !watched.length) return
		const stops = watched.map(night => {
			const source = feed.chat(night)
			return onSnapshot(
				query(messagesRef(night.id), orderBy('createdAt', 'desc'), limit(1)),
				snap =>
					source
						.snapshot(
							snap
								.docChanges()
								.filter(c => c.type === 'added')
								.map(c => {
									const m = c.doc.data({ serverTimestamps: 'estimate' })
									return { ...m, id: c.doc.id, uid: String(m.uid), createdAt: millis(m.createdAt) }
								}),
						)
						.forEach(alert),
				err => console.error('Could not listen for chat', err),
			)
		})
		return () => stops.forEach(stop => stop())
	}, [feed, watchedKey, alert])

	const afk = useCallback(
		(nightId: string, vote: AfkVote | null, serverNow: number) => {
			const input = feed?.afk(nightId, vote, serverNow)
			if (input) alert(input)
		},
		[feed, alert],
	)

	useEffect(() => {
		if (process.env.NODE_ENV === 'production') return
		const w = window as unknown as { __hlAlert?: typeof alert }
		w.__hlAlert = alert
		return () => {
			delete w.__hlAlert
		}
	}, [alert])

	const value = useMemo(() => ({ alert, afk }), [alert, afk])
	return (
		<AlertsContext value={value}>
			{children}
			<Suspense>
				<TabMarker />
			</Suspense>
		</AlertsContext>
	)
}

function TabMarker() {
	const pathname = usePathname()
	useEffect(() => markTab(pathname), [pathname])
	return null
}
