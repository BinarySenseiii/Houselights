import { bearerToken, verifyIdToken } from '@/server/firebaseAuth'
import { KlipyError, KlipyType, searchKlipy } from '@/server/klipy'
import type { NextApiRequest, NextApiResponse } from 'next'

/**
 * GET /api/klipy?type=gifs|stickers&q=…&page=…  (q empty = trending)
 * Signed-in users only (Authorization: Bearer <Firebase ID token>), so the API key's quota can't be used by
 * anyone else. The key stays in KLIPY_API_KEY on the server.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
	res.setHeader('Cache-Control', 'private, no-store')
	if (req.method !== 'GET') {
		res.setHeader('Allow', 'GET')
		return res.status(405).json({ error: 'method-not-allowed' })
	}

	const key = process.env.KLIPY_API_KEY
	if (!key) return res.status(503).json({ error: 'not-configured' })

	const token = bearerToken(req.headers.authorization)
	const uid = token ? await verifyIdToken(token) : null
	if (!uid) return res.status(401).json({ error: 'sign-in-required' })

	const type: KlipyType = req.query.type === 'stickers' ? 'stickers' : 'gifs'
	const q = typeof req.query.q === 'string' ? req.query.q : ''
	const page = Math.min(50, Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1))

	try {
		return res.status(200).json(await searchKlipy({ key, type, q, page, uid }))
	} catch (err) {
		const status = err instanceof KlipyError ? err.status : 502
		return res.status(status).json({ error: status === 429 ? 'rate-limited' : 'unavailable' })
	}
}
