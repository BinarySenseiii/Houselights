/**
 * When to alert someone about something new: a notification under the bell, a chat message in one of their
 * movie nights, or an AFK vote in the screening room they're in. Pure, so every tab decides the same way.
 *
 * - The tab the person is looking at handles alerts. Hidden tabs stay quiet while another tab is visible, so
 *   two open tabs never both chime.
 * - Looking at the conversation already: no alert (an AFK vote still chimes, because it needs an answer).
 * - Elsewhere in the app: a chime and a small in-app toast, except while a movie is on screen.
 * - App in the background: a chime and a desktop notification, each only if switched on.
 */

export type AlertKind = 'notification' | 'chat' | 'afk'

/** Per device, because sound and notification permission belong to the browser, not the account. */
export interface AlertPrefs {
	sound: boolean
	desktop: boolean
}
export const DEFAULT_ALERT_PREFS: AlertPrefs = { sound: true, desktop: false }

export type DesktopPermission = 'default' | 'granted' | 'denied' | 'unsupported'

export interface AlertContext {
	/** The current route, e.g. /nights/abc/screening. */
	path: string
	visible: boolean
	/** Whether some other tab of the app is visible right now. */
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

/** The movie night a route belongs to, if any. */
export const nightOfPath = (path: string) => {
	const m = /^\/nights\/([^/]+)/.exec(clean(path))
	return m && m[1] !== 'join' ? m[1] : null
}

/** A movie is on screen: the screening room. */
export const isWatching = (path: string) => /^\/nights\/[^/]+\/screening$/.test(clean(path))

/** Whether the route already shows what `href` points to. A night's page and its screening room both show its chat. */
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

/** Only things that just happened: older items arrive when a list first loads or reshuffles. */
export const isFresh = (createdAt: number | null, now: number, maxAgeMs = 2 * 60_000) =>
	createdAt === null || now - createdAt < maxAgeMs

export interface KeyValueStore {
	getItem(key: string): string | null
	setItem(key: string, value: string): void
}

const CLAIM_KEY = 'hl-alerted'
const CLAIM_TTL_MS = 10 * 60_000

/**
 * The first caller for an id wins; later callers (in this tab or another) get false. Keeps one notification
 * from alerting twice, even with several tabs open. Remembers ids for ten minutes.
 */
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
	} catch {
		// Storage full or blocked: alerting once in this tab is still better than not at all.
	}
	return true
}

/** "Sam · Friday horror" with the message cut to a line or two. */
export const chatAlertText = (name: string, nightTitle: string, body: string) => ({
	title: `${name} · ${nightTitle}`,
	body: body.length > 120 ? `${body.slice(0, 117)}…` : body,
})
