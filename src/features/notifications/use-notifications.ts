import { useAuth } from '@/features/auth/auth-provider'
import { useSubscription } from '@/hooks/use-subscription'
import { accountDoc } from '@/features/profile/profile-repository'
import { onSnapshot } from 'firebase/firestore'
import { notificationsQuery } from './notification-repository'
import { type AppNotification, DEFAULT_NOTIFY, type NotifyPreferences, normalisePreferences } from './notification'

const NONE: AppNotification[] = []

export const useNotifications = () => {
	const { user } = useAuth()
	const value = useSubscription<AppNotification[]>(user?.uid ?? null, emit =>
		onSnapshot(
			notificationsQuery(user!.uid),
			snap => emit(snap.docs.map(d => ({ ...(d.data() as AppNotification), id: d.id }))),
			error => {
				console.error('Could not load notifications', error)
				emit(NONE)
			},
		),
	)
	const items = value ?? NONE
	return { items, loading: !!user && value === undefined, unread: items.filter(n => !n.read).length }
}

export const useNotifyPreferences = () => {
	const { user } = useAuth()
	const value = useSubscription<NotifyPreferences>(user?.uid ?? null, emit =>
		onSnapshot(
			accountDoc(user!.uid),
			snap => emit(normalisePreferences(snap.data()?.notify)),
			() => emit(DEFAULT_NOTIFY),
		),
	)
	return { prefs: value ?? DEFAULT_NOTIFY, loading: value === undefined }
}
