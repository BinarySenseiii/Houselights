import { useAuth } from '@/features/auth/AuthProvider'
import { accountDoc } from '@/features/profile/firestore'
import { onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { notificationsQuery } from './firestore'
import { AppNotification, DEFAULT_NOTIFY, NotifyPreferences, normalisePreferences } from './types'

/** The signed-in user's latest notifications, live. */
export const useNotifications = () => {
	const { user } = useAuth()
	const [items, setItems] = useState<AppNotification[]>([])
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		if (!user) {
			setItems([])
			setLoading(false)
			return
		}
		setLoading(true)
		return onSnapshot(
			notificationsQuery(user.uid),
			snap => {
				setItems(snap.docs.map(d => ({ ...(d.data() as AppNotification), id: d.id })))
				setLoading(false)
			},
			error => {
				console.error('Could not load notifications', error)
				setLoading(false)
			},
		)
	}, [user])

	return { items, loading, unread: items.filter(n => !n.read).length }
}

/** Notification switches from users/{uid}. Missing values mean on. */
export const useNotifyPreferences = () => {
	const { user } = useAuth()
	const [prefs, setPrefs] = useState<NotifyPreferences>(DEFAULT_NOTIFY)
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		if (!user) return
		return onSnapshot(
			accountDoc(user.uid),
			snap => {
				setPrefs(normalisePreferences(snap.data()?.notify))
				setLoading(false)
			},
			() => setLoading(false),
		)
	}, [user])

	return { prefs, loading }
}
