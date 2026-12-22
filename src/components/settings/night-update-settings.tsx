'use client'

import { toast } from 'sonner'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/features/auth/auth-provider'
import { saveNotifyPreferences } from '@/features/notifications/notification-repository'
import { useNotifyPreferences } from '@/features/notifications/use-notifications'

/** Whether movie-night events (invitations, a film being picked, someone joining) reach your bell. */
export function NightUpdateSettings() {
	const { user } = useAuth()
	const { prefs, loading } = useNotifyPreferences()
	return (
		<Field orientation="horizontal">
			<FieldContent>
				<FieldLabel htmlFor="night-updates">Movie night updates</FieldLabel>
				<FieldDescription>
					Invitations, the film being picked and people joining your nights, in the bell at the top of the page.
				</FieldDescription>
			</FieldContent>
			<Switch
				id="night-updates"
				checked={prefs.nights}
				disabled={loading || !user}
				onCheckedChange={on =>
					user &&
					saveNotifyPreferences(user.uid, { ...prefs, nights: on }).catch(() =>
						toast.error('Couldn’t save that. Try again.'),
					)
				}
			/>
		</Field>
	)
}
