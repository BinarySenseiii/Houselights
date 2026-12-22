import { desktopPermission, requestDesktopPermission, showDesktopNotification } from '@/features/alerts/desktop'
import { DesktopPermission } from '@/features/alerts/logic'
import { useAlertPrefs } from '@/features/alerts/prefs'
import { audioSupported, playChime, unlockAudio } from '@/features/alerts/sound'
import { Alert, Button, Group, Stack, Switch, Text } from '@mantine/core'
import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

const PERMISSION_NOTE: Partial<Record<DesktopPermission, string>> = {
	unsupported: 'This browser doesn’t support desktop notifications. Chimes and the bell still work.',
	denied: 'Notifications are blocked for this site. Allow them from the icon at the left of the address bar, then switch this on again.',
}

/** The permission can change in the browser's own settings, so it's read again whenever the tab comes back. */
export const useDesktopPermission = () => {
	const [permission, setPermission] = useState<DesktopPermission>('default')
	useEffect(() => {
		const read = () => setPermission(desktopPermission())
		read()
		window.addEventListener('focus', read)
		document.addEventListener('visibilitychange', read)
		return () => {
			window.removeEventListener('focus', read)
			document.removeEventListener('visibilitychange', read)
		}
	}, [])
	return [permission, setPermission] as const
}

export const sendTestNotification = () =>
	showDesktopNotification({
		title: 'Desktop notifications are on',
		body: 'Chat messages, invites and AFK votes show here while ReelRiot is in the background.',
		tag: 'rr-test',
		onClick: () => undefined,
	})

/** Asks for permission (from a click), then switches desktop notifications on. Returns the permission. */
export const enableDesktopNotifications = async (setDesktop: (on: boolean) => void) => {
	const permission = desktopPermission() === 'default' ? await requestDesktopPermission() : desktopPermission()
	if (permission === 'granted') {
		setDesktop(true)
		sendTestNotification()
		toast.success('Desktop notifications turned on')
	} else if (permission === 'denied') {
		toast.error('Notifications are blocked for this site. Allow them in the browser’s site settings.')
	} else if (permission === 'unsupported') {
		toast.error('This browser doesn’t support desktop notifications.')
	}
	return permission
}

/** Settings > Sounds and desktop notifications. Saved in this browser only. */
const AlertSettings = () => {
	const [prefs, update] = useAlertPrefs()
	const [permission, setPermission] = useDesktopPermission()
	const [hasAudio, setHasAudio] = useState(true)
	const [asking, setAsking] = useState(false)
	useEffect(() => setHasAudio(audioSupported()), [])

	const testSound = async () => {
		await unlockAudio()
		if (!playChime('notify', { force: true })) toast.error('This browser didn’t allow sound. Click the page once and try again.')
	}

	const toggleSound = async (on: boolean) => {
		update({ sound: on })
		if (on) await testSound()
	}

	const toggleDesktop = async (on: boolean) => {
		if (!on) {
			update({ desktop: false })
			return
		}
		setAsking(true)
		setPermission(await enableDesktopNotifications(value => update({ desktop: value })))
		setAsking(false)
	}

	const desktopOn = prefs.desktop && permission === 'granted'

	return (
		<Stack spacing="lg">
			<div>
				<Switch
					size="md"
					label="Notification sounds"
					description="A soft chime for new notifications, chat messages and AFK votes. While a movie is playing, only AFK votes chime."
					checked={prefs.sound && hasAudio}
					disabled={!hasAudio}
					onChange={e => toggleSound(e.currentTarget.checked)}
				/>
				{hasAudio && prefs.sound && (
					<Button variant="subtle" size="xs" ml={54} mt={4} onClick={testSound}>
						Play the chime
					</Button>
				)}
			</div>

			<div>
				<Switch
					size="md"
					label="Desktop notifications"
					description="Chat messages, invites and AFK votes while ReelRiot is in the background or you’re in another tab. Click one to jump straight there."
					checked={desktopOn}
					disabled={permission === 'unsupported' || asking}
					onChange={e => toggleDesktop(e.currentTarget.checked)}
				/>
				{PERMISSION_NOTE[permission] && (
					<Alert color={permission === 'denied' ? 'red' : 'gray'} variant="light" mt="sm" ml={54}>
						{PERMISSION_NOTE[permission]}
					</Alert>
				)}
				{desktopOn && (
					<Group ml={54} mt={4}>
						<Button
							variant="subtle"
							size="xs"
							onClick={() => {
								if (!sendTestNotification()) toast.error('The browser didn’t show it. Check notifications are allowed for this browser in your system settings.')
							}}
						>
							Send a test notification
						</Button>
					</Group>
				)}
			</div>

			<Text size="xs" color="dimmed">
				These two switches apply to this browser only. Nothing chimes or pops up for something you’re already looking at.
			</Text>
		</Stack>
	)
}

export default AlertSettings
