export type AlertKind = 'notification' | 'chat' | 'afk'

export interface AlertPrefs {
	sound: boolean
	desktop: boolean
}
export const DEFAULT_ALERT_PREFS: AlertPrefs = { sound: true, desktop: false }

export type DesktopPermission = 'default' | 'granted' | 'denied' | 'unsupported'

export interface AlertContext {
	path: string
	visible: boolean
	otherTabVisible: boolean
	prefs: AlertPrefs
	permission: DesktopPermission
}

export interface AlertPlan {
	sound: boolean
	desktop: boolean
	toast: boolean
}

const NONE: AlertPlan = { sound: false, desktop: false, toast: false }

const clean = (path: string) => path.split(/[?#]/)[0].replace(/\/$/, '') || '/'

export const nightOfPath = (path: string) => {
	const m = /^\/nights\/([^/]+)/.exec(clean(path))
	return m && m[1] !== 'join' ? m[1] : null
}

export const isWatching = (path: string) => /^\/nights\/[^/]+\/screening$/.test(clean(path))

export const isViewing = (path: string, href: string) => {
	const here = clean(path)
	const there = clean(href)
	if (here === there) return true
	const night = nightOfPath(there)
	return !!night && nightOfPath(here) === night
}

export const planAlert = (kind: AlertKind, href: string, ctx: AlertContext): AlertPlan => {
	const desktop = ctx.prefs.desktop && ctx.permission === 'granted'
	if (!ctx.visible) return ctx.otherTabVisible ? NONE : { sound: ctx.prefs.sound, desktop, toast: false }
	if (isViewing(ctx.path, href)) return { sound: kind === 'afk' && ctx.prefs.sound, desktop: false, toast: false }
	const watching = isWatching(ctx.path)
	return { sound: ctx.prefs.sound && !watching, desktop: false, toast: !watching }
}

export const isFresh = (createdAt: number | null, now: number, maxAgeMs = 2 * 60_000) =>
	createdAt === null || now - createdAt < maxAgeMs

export interface KeyValueStore {
	getItem(key: string): string | null
	setItem(key: string, value: string): void
}

const CLAIM_KEY = 'hl-alerted'
const CLAIM_TTL_MS = 10 * 60_000

export const claimOnce = (id: string, store: KeyValueStore, now = Date.now()) => {
	let seen: Record<string, number> = {}
	try {
		seen = JSON.parse(store.getItem(CLAIM_KEY) || '{}') ?? {}
	} catch {
		seen = {}
	}
	for (const [key, at] of Object.entries(seen)) if (now - at > CLAIM_TTL_MS) delete seen[key]
	if (seen[id]) return false
	seen[id] = now
	try {
		store.setItem(CLAIM_KEY, JSON.stringify(seen))
	} catch {}
	return true
}

export const chatAlertText = (name: string, nightTitle: string, body: string) => ({
	title: `${name} · ${nightTitle}`,
	body: body.length > 120 ? `${body.slice(0, 117)}…` : body,
})
