import { type DesktopPermission } from './logic'

/** Desktop notifications with the browser's own Notifications API: free, no push service involved. */

export const desktopPermission = (): DesktopPermission => {
	if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
	return Notification.permission
}

/** Must be called from a click: browsers ignore or block permission prompts that appear out of nowhere. */
export const requestDesktopPermission = async (): Promise<DesktopPermission> => {
	if (desktopPermission() === 'unsupported') return 'unsupported'
	try {
		return await Notification.requestPermission()
	} catch {
		return desktopPermission()
	}
}

export interface DesktopAlert {
	title: string
	body: string
	/** The same tag replaces an earlier notification instead of stacking a duplicate. */
	tag: string
	icon?: string
	onClick: () => void
}

/** Shows a notification; false if the browser refuses (some only allow them from a service worker). */
export const showDesktopNotification = ({ title, body, tag, icon, onClick }: DesktopAlert) => {
	if (desktopPermission() !== 'granted') return false
	try {
		// Silent: the app plays its own chime when sounds are on, so the two settings stay independent.
		const n = new Notification(title, { body, tag, icon: icon || '/favicon.ico', silent: true })
		n.onclick = () => {
			window.focus()
			onClick()
			n.close()
		}
		return true
	} catch {
		return false
	}
}
