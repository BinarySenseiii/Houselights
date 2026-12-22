import { beforeAll, describe, expect, it, vi } from 'vitest'
import type * as PrefsModule from './prefs'

// A small stand-in for the browser window: storage plus events.
const store = new Map<string, string>()
const fakeWindow = Object.assign(new EventTarget(), {
	localStorage: {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => void store.set(k, v),
	},
})
const storageEvent = (key: string) => Object.assign(new Event('storage'), { key })

let prefs: typeof PrefsModule
beforeAll(async () => {
	vi.stubGlobal('window', fakeWindow)
	prefs = await import('./prefs')
})

describe('alert prefs', () => {
	it('defaults to sound on, desktop off', () => {
		expect(prefs.getAlertPrefs()).toEqual({ sound: true, desktop: false })
	})

	it('saves changes', () => {
		prefs.setAlertPrefs({ desktop: true })
		expect(JSON.parse(store.get('hl-alert-prefs')!)).toEqual({ sound: true, desktop: true })
	})

	it('picks up a change made in another tab, with nothing subscribed', () => {
		store.set('hl-alert-prefs', JSON.stringify({ sound: false, desktop: true }))
		fakeWindow.dispatchEvent(storageEvent('hl-alert-prefs'))
		expect(prefs.getAlertPrefs()).toEqual({ sound: false, desktop: true })
	})
})
