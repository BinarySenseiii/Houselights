'use client'

import { BellRing } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { enableDesktopNotifications, useDesktopPermission } from '@/features/alerts/desktop-permission'
import { useAlertPrefs } from '@/features/alerts/prefs'
import { useClientValue } from '@/hooks/use-client-value'

const DISMISSED_KEY = 'hl-alerts-prompt-dismissed'

const wasDismissed = () => {
	try {
		return window.localStorage.getItem(DISMISSED_KEY) === '1'
	} catch {
		return false
	}
}

export function EnableAlertsPrompt() {
	const [prefs, update] = useAlertPrefs()
	const permission = useDesktopPermission()
	const dismissedBefore = useClientValue(wasDismissed, true)
	const [dismissed, setDismissed] = useState(false)

	if (dismissedBefore || dismissed || prefs.desktop || permission !== 'default') return null

	const dismiss = () => {
		setDismissed(true)
		try {
			window.localStorage.setItem(DISMISSED_KEY, '1')
		} catch {}
	}

	return (
		<div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
			<BellRing className="size-5 shrink-0 text-primary" aria-hidden />
			<p className="flex-1 text-sm">
				Get a desktop notification when someone messages, invites you or calls an AFK vote while Houselights is in the
				background.
			</p>
			<div className="flex gap-2">
				<Button size="sm" variant="ghost" onClick={dismiss}>
					Not now
				</Button>
				<Button
					size="sm"
					onClick={async () => {
						await enableDesktopNotifications(on => update({ desktop: on }))
						dismiss()
					}}
				>
					Turn on
				</Button>
			</div>
		</div>
	)
}
