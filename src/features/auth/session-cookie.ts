export const SESSION_HINT_COOKIE = 'hl_signed_in'

const MAX_AGE = 60 * 60 * 24 * 30

export const setSessionHint = (signedIn: boolean) => {
	if (typeof document === 'undefined') return
	const secure = location.protocol === 'https:' ? '; Secure' : ''
	document.cookie = signedIn
		? `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure}`
		: `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
}

export const safeNextPath = (value: string | null | undefined, fallback = '/nights') =>
	value && /^\/(?!\/)[^\s\\]*$/.test(value) && !value.startsWith('/sign-') ? value : fallback
