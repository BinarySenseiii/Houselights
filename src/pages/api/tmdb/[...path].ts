import { TMDB_API_BASEURL, getTmdbKey, isAllowedTmdbPath } from '@/server/tmdb'
import type { NextApiRequest, NextApiResponse } from 'next'

/**
 * Server-side proxy for TMDB, so the API key never reaches the browser.
 * GET /api/tmdb/movie/tt0816692/credits?language=en-US  ->  TMDB /movie/tt0816692/credits
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
	if (req.method !== 'GET') {
		res.setHeader('Allow', 'GET')
		return res.status(405).json({ status_message: 'Method not allowed' })
	}

	const raw = req.query.path
	const segments = (Array.isArray(raw) ? raw : [raw ?? '']).filter(Boolean)
	if (!isAllowedTmdbPath(segments)) {
		return res.status(400).json({ status_message: 'Unsupported TMDB path' })
	}

	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(req.query)) {
		if (key === 'path' || key === 'api_key' || value === undefined) continue
		for (const v of Array.isArray(value) ? value : [value]) params.append(key, v)
	}

	let key: string
	try {
		key = getTmdbKey()
	} catch (error) {
		return res.status(500).json({ status_message: (error as Error).message })
	}
	params.set('api_key', key)

	try {
		const upstream = await fetch(`${TMDB_API_BASEURL}/${segments.join('/')}?${params.toString()}`, {
			headers: { accept: 'application/json' },
		})
		const body = await upstream.json()
		if (upstream.ok) {
			res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
		}
		return res.status(upstream.status).json(body)
	} catch {
		return res.status(502).json({ status_message: 'TMDB could not be reached' })
	}
}
