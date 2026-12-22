import { useCallback, useSyncExternalStore } from 'react'
import { type AlertPrefs, DEFAULT_ALERT_PREFS } from './logic'

/**
 * Sound and desktop switches, saved in this browser: whether a device may chime or show notifications is
 * that device's business (the bell's per-type switches live on the account instead).
 */

const KEY = 'hl-alert-prefs'
const listeners = new Set<() => void>()
let cached: AlertPrefs | null = null

const read = (): AlertPrefs => {
	if (typeof window === 'undefined') return DEFAULT_ALERT_PREFS
	listenForOtherTabs()
	if (cached) return cached
	try {
		const raw = JSON.parse(window.localStorage.getItem(KEY) || '{}')
		cached = {
			sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULT_ALERT_PREFS.sound,
			desktop: typeof raw.desktop === 'boolean' ? raw.desktop : DEFAULT_ALERT_PREFS.desktop,
		}
	} catch {
		cached = DEFAULT_ALERT_PREFS
	}
	return cached
}

// Changes made in another tab. Listened for once, for the whole page: the alerts read these prefs even when
// no settings switch is on screen.
let listening = false
const listenForOtherTabs = () => {
	if (listening || typeof window === 'undefined') return
	listening = true
	window.addEventListener('storage', e => {
		if (e.key !== KEY && e.key !== null) return
		cached = null
		listeners.forEach(l => l())
	})
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

export const getAlertPrefs = read

export const setAlertPrefs = (next: Partial<AlertPrefs>) => {
	cached = { ...read(), ...next }
	try {
		window.localStorage.setItem(KEY, JSON.stringify(cached))
	} catch {
		// Private mode with storage blocked: the change lasts for this visit.
	}
	listeners.forEach(l => l())
}

export const useAlertPrefs = () => {
	const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT_ALERT_PREFS)
	const update = useCallback((next: Partial<AlertPrefs>) => setAlertPrefs(next), [])
	return [prefs, update] as const
}
