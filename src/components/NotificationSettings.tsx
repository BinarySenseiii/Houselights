import { useAuth } from '@/features/auth/AuthProvider'
import { saveNotifyPreferences } from '@/features/notifications/firestore'
import { NotifyPreference, PREFERENCE_LABELS } from '@/features/notifications/types'
import { useNotifyPreferences } from '@/features/notifications/useNotifications'
import { Skeleton, Stack, Switch } from '@mantine/core'
import React, { useState } from 'react'
import toast from 'react-hot-toast'

const ORDER: NotifyPreference[] = ['likes', 'replies', 'mentions', 'follows', 'collections', 'nights']

/** Each switch saves as soon as it changes. */
const NotificationSettings = () => {
	const { user } = useAuth()
	const { prefs, loading } = useNotifyPreferences()
	const [saving, setSaving] = useState<NotifyPreference | null>(null)
	if (!user) return null
	if (loading) return <Skeleton height={120} />

	const toggle = async (key: NotifyPreference, value: boolean) => {
		setSaving(key)
		try {
			await saveNotifyPreferences(user.uid, { ...prefs, [key]: value })
			toast.success(value ? `${PREFERENCE_LABELS[key].label} turned on` : `${PREFERENCE_LABELS[key].label} turned off`)
		} catch (err) {
			console.error(err)
			toast.error('Could not save that setting. Try again.')
		} finally {
			setSaving(null)
		}
	}

	return (
		<Stack spacing="lg">
			{ORDER.map(key => (
				<Switch
					key={key}
					size="md"
					label={PREFERENCE_LABELS[key].label}
					description={PREFERENCE_LABELS[key].description}
					checked={prefs[key]}
					disabled={saving === key}
					onChange={e => toggle(key, e.currentTarget.checked)}
				/>
			))}
		</Stack>
	)
}

export default NotificationSettings
