'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import {
	enableDesktopNotifications,
	sendTestNotification,
	useDesktopPermission,
} from '@/features/alerts/desktop-permission'
import { type DesktopPermission } from '@/features/alerts/logic'
import { useAlertPrefs } from '@/features/alerts/prefs'
import { useClientValue } from '@/hooks/use-client-value'
import { audioSupported, playChime, unlockAudio } from '@/features/alerts/sound'

const PERMISSION_NOTE: Partial<Record<DesktopPermission, string>> = {
	unsupported: 'This browser doesn’t support desktop notifications. Chimes and the bell still work.',
	denied:
		'Notifications are blocked for this site. Allow them from the icon at the left of the address bar, then switch this on again.',
}

export function AlertSettings() {
	const [prefs, update] = useAlertPrefs()
	const permission = useDesktopPermission()
	const hasAudio = useClientValue(audioSupported, true)
	const [asking, setAsking] = useState(false)

	const testSound = async () => {
		await unlockAudio()
		if (!playChime('notify', { force: true }))
			toast.error('This browser didn’t allow sound. Click the page once and try again.')
	}

	const desktopOn = prefs.desktop && permission === 'granted'

	return (
		<FieldGroup>
			<Field orientation="horizontal">
				<FieldContent>
					<FieldLabel htmlFor="sound">Notification sounds</FieldLabel>
					<FieldDescription>
						A soft chime for new invitations, chat messages and AFK votes. While a film is playing, only AFK votes
						chime.
					</FieldDescription>
					{hasAudio && prefs.sound && (
						<Button variant="link" size="sm" className="h-auto self-start p-0" onClick={testSound}>
							Play the chime
						</Button>
					)}
				</FieldContent>
				<Switch
					id="sound"
					checked={prefs.sound && hasAudio}
					disabled={!hasAudio}
					onCheckedChange={async on => {
						update({ sound: on })
						if (on) await testSound()
					}}
				/>
			</Field>
			<Field orientation="horizontal">
				<FieldContent>
					<FieldLabel htmlFor="desktop">Desktop notifications</FieldLabel>
					<FieldDescription>
						Chat messages, invitations and AFK votes while Houselights is in the background. Click one to jump straight
						there.
					</FieldDescription>
					{PERMISSION_NOTE[permission] && (
						<Alert variant={permission === 'denied' ? 'destructive' : 'default'} className="mt-2">
							<AlertDescription>{PERMISSION_NOTE[permission]}</AlertDescription>
						</Alert>
					)}
					{desktopOn && (
						<Button
							variant="link"
							size="sm"
							className="h-auto self-start p-0"
							onClick={() =>
								!sendTestNotification() &&
								toast.error(
									'The browser didn’t show it. Check notifications are allowed for this browser in your system settings.',
								)
							}
						>
							Send a test notification
						</Button>
					)}
				</FieldContent>
				<Switch
					id="desktop"
					checked={desktopOn}
					disabled={permission === 'unsupported' || asking}
					onCheckedChange={async on => {
						if (!on) return update({ desktop: false })
						setAsking(true)
						await enableDesktopNotifications(value => update({ desktop: value }))
						setAsking(false)
					}}
				/>
			</Field>
		</FieldGroup>
	)
}
