import { describe, expect, it } from 'vitest'
import {
	type AlertContext,
	DEFAULT_ALERT_PREFS,
	type KeyValueStore,
	chatAlertText,
	claimOnce,
	isFresh,
	isViewing,
	isWatching,
	nightOfPath,
	planAlert,
} from './logic'

const ctx = (over: Partial<AlertContext> = {}): AlertContext => ({
	path: '/dashboard',
	visible: true,
	otherTabVisible: false,
	prefs: { sound: true, desktop: true },
	permission: 'granted',
	...over,
})

describe('routes', () => {
	it('knows which night a page belongs to', () => {
		expect(nightOfPath('/nights/abc')).toBe('abc')
		expect(nightOfPath('/nights/abc/screening?x=1')).toBe('abc')
		expect(nightOfPath('/nights/join/CODE')).toBeNull()
		expect(nightOfPath('/nights')).toBeNull()
	})
	it('treats a night page and its screening room as the same conversation', () => {
		expect(isViewing('/nights/abc/screening', '/nights/abc')).toBe(true)
		expect(isViewing('/nights/abc', '/nights/abc/screening')).toBe(true)
		expect(isViewing('/nights/xyz', '/nights/abc')).toBe(false)
		expect(isViewing('/title/603', '/title/603#reviews')).toBe(true)
	})
	it('knows when a movie is on', () => {
		expect(isWatching('/nights/abc/screening')).toBe(true)
		expect(isWatching('/nights/abc')).toBe(false)
	})
})

describe('planning an alert', () => {
	it('stays quiet in the conversation you are looking at', () => {
		expect(planAlert('chat', '/nights/abc', ctx({ path: '/nights/abc' }))).toEqual({
			sound: false,
			desktop: false,
			toast: false,
		})
	})
	it('still chimes for an AFK vote in the room you are in', () => {
		expect(planAlert('afk', '/nights/abc/screening', ctx({ path: '/nights/abc/screening' }))).toEqual({
			sound: true,
			desktop: false,
			toast: false,
		})
	})
	it('chimes and shows a toast elsewhere in the app', () => {
		expect(planAlert('notification', '/nights/abc', ctx())).toEqual({ sound: true, desktop: false, toast: true })
	})
	it('does not interrupt a movie for something else', () => {
		expect(planAlert('chat', '/nights/other', ctx({ path: '/nights/abc/screening' }))).toEqual({
			sound: false,
			desktop: false,
			toast: false,
		})
	})
	it('uses the desktop when the app is in the background', () => {
		expect(planAlert('chat', '/nights/abc', ctx({ visible: false, path: '/nights/abc' }))).toEqual({
			sound: true,
			desktop: true,
			toast: false,
		})
	})
	it('leaves it to the visible tab', () => {
		expect(planAlert('chat', '/nights/abc', ctx({ visible: false, otherTabVisible: true }))).toEqual({
			sound: false,
			desktop: false,
			toast: false,
		})
	})
	it('keeps sound and desktop independent', () => {
		const bg = { visible: false }
		expect(planAlert('notification', '/x', ctx({ ...bg, prefs: { sound: false, desktop: true } }))).toMatchObject({
			sound: false,
			desktop: true,
		})
		expect(planAlert('notification', '/x', ctx({ ...bg, prefs: { sound: true, desktop: false } }))).toMatchObject({
			sound: true,
			desktop: false,
		})
	})
	it('needs permission for desktop notifications', () => {
		for (const permission of ['default', 'denied', 'unsupported'] as const) {
			expect(planAlert('notification', '/x', ctx({ visible: false, permission })).desktop).toBe(false)
		}
	})
	it('starts with sound on and desktop off', () => {
		expect(DEFAULT_ALERT_PREFS).toEqual({ sound: true, desktop: false })
	})
})

describe('duplicates', () => {
	const memory = (): KeyValueStore => {
		const data = new Map<string, string>()
		return { getItem: k => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
	}
	it('alerts once per id across callers', () => {
		const store = memory()
		expect(claimOnce('n:1', store, 1000)).toBe(true)
		expect(claimOnce('n:1', store, 2000)).toBe(false)
		expect(claimOnce('n:2', store, 2000)).toBe(true)
	})
	it('forgets ids after ten minutes', () => {
		const store = memory()
		claimOnce('n:1', store, 0)
		expect(claimOnce('n:1', store, 11 * 60_000)).toBe(true)
	})
	it('survives broken storage', () => {
		const store = { getItem: () => '{not json', setItem: () => undefined }
		expect(claimOnce('n:1', store)).toBe(true)
	})
	it('ignores old items', () => {
		expect(isFresh(null, 10)).toBe(true)
		expect(isFresh(0, 60_000)).toBe(true)
		expect(isFresh(0, 5 * 60_000)).toBe(false)
	})
	it('keeps chat alerts short', () => {
		expect(chatAlertText('Sam', 'Friday', 'x'.repeat(200)).body).toHaveLength(118)
		expect(chatAlertText('Sam', 'Friday', 'hi').title).toBe('Sam · Friday')
	})
})
