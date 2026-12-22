import { type DesktopPermission } from './logic'

export const desktopPermission = (): DesktopPermission => {
	if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
	return Notification.permission
}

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
	tag: string
	icon?: string
	onClick: () => void
}

export const showDesktopNotification = ({ title, body, tag, icon, onClick }: DesktopAlert) => {
	if (desktopPermission() !== 'granted') return false
	try {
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
