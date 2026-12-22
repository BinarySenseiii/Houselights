import { type NextRequest } from 'next/server'
import { serverEnv } from '@/server/env'
import { bearerToken, verifyIdToken } from '@/server/firebase-auth'
import { KlipyError, searchKlipy, type KlipyType } from '@/server/klipy'

/**
 * GET /api/klipy?type=gifs|stickers&q=…&page=… (no q: trending). Signed-in people only, using their
 * Firebase ID token, so nobody else can spend the KLIPY key's quota. The key never leaves the server.
 */
export async function GET(request: NextRequest) {
	const headers = { 'Cache-Control': 'private, no-store' }
	const key = serverEnv.KLIPY_API_KEY
	if (!key) return Response.json({ error: 'not-configured' }, { status: 503, headers })

	const token = bearerToken(request.headers.get('authorization') ?? undefined)
	const uid = token ? await verifyIdToken(token) : null
	if (!uid) return Response.json({ error: 'sign-in-required' }, { status: 401, headers })

	const sp = request.nextUrl.searchParams
	const type: KlipyType = sp.get('type') === 'stickers' ? 'stickers' : 'gifs'
	const page = Math.min(50, Math.max(1, Number.parseInt(sp.get('page') ?? '1', 10) || 1))
	try {
		return Response.json(await searchKlipy({ key, type, q: sp.get('q') ?? '', page, uid }), { headers })
	} catch (err) {
		const status = err instanceof KlipyError ? err.status : 502
		return Response.json({ error: status === 429 ? 'rate-limited' : 'unavailable' }, { status, headers })
	}
}
