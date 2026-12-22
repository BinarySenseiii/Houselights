const LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup'

const verified = new Map<string, { uid: string; until: number }>()
const REMEMBER_MS = 5 * 60_000

export const bearerToken = (header: string | string[] | undefined) => {
	const value = Array.isArray(header) ? header[0] : header
	const match = value?.match(/^Bearer\s+([A-Za-z0-9._-]+)$/)
	return match ? match[1] : null
}

export const verifyIdToken = async (token: string): Promise<string | null> => {
	const now = Date.now()
	const known = verified.get(token)
	if (known && known.until > now) return known.uid

	const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
	if (!apiKey) return null
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), 4000)
	try {
		const res = await fetch(`${LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ idToken: token }),
			signal: controller.signal,
		})
		if (!res.ok) return null
		const data = (await res.json()) as { users?: { localId?: string }[] }
		const uid = data.users?.[0]?.localId
		if (!uid) return null
		if (verified.size > 500) verified.clear()
		verified.set(token, { uid, until: now + REMEMBER_MS })
		return uid
	} catch {
		return null
	} finally {
		clearTimeout(timer)
	}
}
