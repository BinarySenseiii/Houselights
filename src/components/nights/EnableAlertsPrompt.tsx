import { enableDesktopNotifications, useDesktopPermission } from '@/components/AlertSettings'
import { useAlertPrefs } from '@/features/alerts/prefs'
import { Button, Group, Paper, Text } from '@mantine/core'
import React, { useEffect, useState } from 'react'
import { BsBell } from 'react-icons/bs'

const DISMISSED_KEY = 'rr-alerts-prompt-dismissed'

/**
 * Offered once, on a movie night's page: the moment chat and invites start to matter. The browser's own
 * permission prompt only appears after the person clicks "Turn on".
 */
const EnableAlertsPrompt = () => {
	const [prefs, update] = useAlertPrefs()
	const [permission, setPermission] = useDesktopPermission()
	const [dismissed, setDismissed] = useState(true)
	useEffect(() => {
		try {
			setDismissed(window.localStorage.getItem(DISMISSED_KEY) === '1')
		} catch {
			setDismissed(false)
		}
	}, [])

	if (dismissed || prefs.desktop || permission !== 'default') return null

	const dismiss = () => {
		setDismissed(true)
		try {
			window.localStorage.setItem(DISMISSED_KEY, '1')
		} catch {
			// Storage blocked: it'll ask again next visit.
		}
	}

	return (
		<Paper p="sm" radius="md" mb="lg" style={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
			<Group position="apart" noWrap spacing="sm">
				<Group spacing="sm" noWrap className="min-w-0">
					<BsBell size={18} style={{ color: 'var(--rr-muted)', flexShrink: 0 }} aria-hidden />
					<Text size="sm">Get a desktop notification when someone messages, invites you or calls an AFK vote while ReelRiot is in the background.</Text>
				</Group>
				<Group spacing="xs" noWrap>
					<Button variant="subtle" color="gray" size="xs" onClick={dismiss}>
						Not now
					</Button>
					<Button
						size="xs"
						onClick={async () => {
							setPermission(await enableDesktopNotifications(on => update({ desktop: on })))
							dismiss()
						}}
					>
						Turn on
					</Button>
				</Group>
			</Group>
		</Paper>
	)
}

export default EnableAlertsPrompt
