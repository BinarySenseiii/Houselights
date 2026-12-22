'use client'

import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { desktopPermission, requestDesktopPermission, showDesktopNotification } from './desktop'
import { type DesktopPermission } from './logic'

const listeners = new Set<() => void>()

/** The permission can change in the browser's own settings, so it's read again whenever the tab comes back. */
const subscribe = (listener: () => void) => {
	listeners.add(listener)
	window.addEventListener('focus', listener)
	document.addEventListener('visibilitychange', listener)
	return () => {
		listeners.delete(listener)
		window.removeEventListener('focus', listener)
		document.removeEventListener('visibilitychange', listener)
	}
}

const serverPermission = (): DesktopPermission => 'default'

export function useDesktopPermission(): DesktopPermission {
	return useSyncExternalStore(subscribe, desktopPermission, serverPermission)
}

export const sendTestNotification = () =>
	showDesktopNotification({
		title: 'Desktop notifications are on',
		body: 'Chat messages, invitations and AFK votes show here while Houselights is in the background.',
		tag: 'hl-test',
		icon: '/icon.svg',
		onClick: () => undefined,
	})

/** Asks for permission (from a click), then switches desktop notifications on. Returns the permission. */
export async function enableDesktopNotifications(setDesktop: (on: boolean) => void) {
	const permission = desktopPermission() === 'default' ? await requestDesktopPermission() : desktopPermission()
	listeners.forEach(l => l())
	if (permission === 'granted') {
		setDesktop(true)
		sendTestNotification()
		toast.success('Desktop notifications turned on')
	} else if (permission === 'denied')
		toast.error('Notifications are blocked for this site. Allow them in the browser’s site settings.')
	else if (permission === 'unsupported') toast.error('This browser doesn’t support desktop notifications.')
	return permission
}
