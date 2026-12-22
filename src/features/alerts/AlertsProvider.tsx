import { useAuth } from '@/features/auth/AuthProvider'
import { messagePreview } from '@/features/nights/chatMedia'
import { messagesRef, nightHref } from '@/features/nights/firestore'
import { useMyNights } from '@/features/nights/hooks'
import { notificationsQuery } from '@/features/notifications/firestore'
import { notificationText } from '@/features/notifications/types'
import { Avatar, Group, Text, UnstyledButton } from '@mantine/core'
import { Timestamp, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useRouter } from 'next/router'
import React, { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import toast from 'react-hot-toast'
import { desktopPermission, showDesktopNotification } from './desktop'
import { AlertKind, chatAlertText, claimOnce, isFresh, planAlert } from './logic'
import { getAlertPrefs } from './prefs'
import { Chime, playChime, unlockAudioOnInteraction } from './sound'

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
export const useAlerts = () => useContext(AlertsContext)

const CHIME: Record<AlertKind, Chime> = { notification: 'notify', chat: 'chat', afk: 'afk' }
// At most this many movie nights are watched for new chat messages: the most recently active ones.
const CHAT_NIGHTS = 10

// ---- Which tab is in front ---------------------------------------------------------------------------------
// The tab the person is looking at handles alerts; it notes itself here so hidden tabs stay quiet.
const VISIBLE_KEY = 'rr-visible-tab'
const VISIBLE_STALE_MS = 90_000
const tabId = typeof window === 'undefined' ? '' : Math.random().toString(36).slice(2)

/** In front: the tab is showing and its window has focus (not just uncovered behind another app). */
const inFront = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus()

const markTab = (path: string) => {
	try {
		if (inFront()) window.localStorage.setItem(VISIBLE_KEY, JSON.stringify({ id: tabId, path, at: Date.now() }))
		else if (JSON.parse(window.localStorage.getItem(VISIBLE_KEY) || '{}').id === tabId) window.localStorage.removeItem(VISIBLE_KEY)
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

const AlertToast = ({ title, body, icon, onOpen }: { title: string; body: string; icon?: string; onOpen: () => void }) => (
	<UnstyledButton onClick={onOpen} className="text-left" aria-label={`${title}: ${body}. Open`}>
		<Group spacing="sm" noWrap align="flex-start">
			<Avatar src={icon || undefined} radius="xl" size={30} imageProps={{ referrerPolicy: 'no-referrer' }}>
				{title.charAt(0).toUpperCase()}
			</Avatar>
			<div className="min-w-0">
				<Text size="sm" fw={700} lineClamp={1}>
					{title}
				</Text>
				<Text size="xs" color="dimmed" lineClamp={2}>
					{body}
				</Text>
			</div>
		</Group>
	</UnstyledButton>
)

/**
 * Chimes, in-app toasts and desktop notifications for new notifications, chat messages in your movie nights,
 * and AFK votes (sent in by the screening room through useAlerts). Everything is free and browser-native.
 */
export const AlertsProvider = ({ children }: { children: ReactNode }) => {
	const router = useRouter()
	const { user } = useAuth()
	const { nights } = useMyNights()
	const pathRef = useRef(router.asPath)
	pathRef.current = router.asPath

	useEffect(() => unlockAudioOnInteraction(), [])

	// Keep track of which tab is in front.
	useEffect(() => {
		const update = () => markTab(pathRef.current)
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
	useEffect(() => markTab(router.asPath), [router.asPath])

	const alert = useCallback(
		(input: AlertInput) => {
			const visible = inFront()
			const plan = planAlert(input.kind, input.href, {
				path: pathRef.current,
				visible,
				otherTabVisible: !visible && otherTabInFront(),
				prefs: getAlertPrefs(),
				permission: desktopPermission(),
			})
			if (!plan.sound && !plan.desktop && !plan.toast) return
			if (!claimOnce(input.id, window.localStorage)) return
			const open = () => router.push(input.href)
			if (plan.sound) playChime(CHIME[input.kind])
			if (plan.desktop) showDesktopNotification({ title: input.title, body: input.body, tag: input.id, icon: input.icon, onClick: open })
			if (plan.toast)
				toast(
					t => (
						<AlertToast
							title={input.title}
							body={input.body}
							icon={input.icon}
							onOpen={() => {
								toast.dismiss(t.id)
								open()
							}}
						/>
					),
					{ id: input.id, duration: 5000 },
				)
		},
		[router],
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

	// New chat messages in your most recently active movie nights.
	const watched = useMemo(
		() =>
			[...nights]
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
						alert({ id: `m:${night.id}:${change.doc.id}`, kind: 'chat', ...text, href: nightHref(night.id), icon: m.photo })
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
		const w = window as unknown as { __rrAlert?: typeof alert }
		w.__rrAlert = alert
		return () => {
			delete w.__rrAlert
		}
	}, [alert])

	const value = useMemo(() => ({ alert }), [alert])
	return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>
}
