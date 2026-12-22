/**
 * A first-party hint cookie that someone is signed in, so the proxy can send signed-out visitors from app
 * pages to sign-in before anything renders. It is not a credential: Firestore's security rules check every
 * read and write against the real Firebase session.
 */
export const SESSION_HINT_COOKIE = 'hl_signed_in'

const MAX_AGE = 60 * 60 * 24 * 30

export const setSessionHint = (signedIn: boolean) => {
	if (typeof document === 'undefined') return
	const secure = location.protocol === 'https:' ? '; Secure' : ''
	document.cookie = signedIn
		? `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure}`
		: `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
}

/** Only same-site paths are allowed after sign-in, so a crafted link can't bounce people elsewhere. */
export const safeNextPath = (value: string | null | undefined, fallback = '/nights') =>
	value && /^\/(?!\/)[^\s\\]*$/.test(value) && !value.startsWith('/sign-') ? value : fallback
