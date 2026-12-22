import { type NextRequest } from 'next/server'
import { searchMovies } from '@/server/tmdb'

/** GET /api/movies/search?q=… : film search for the shortlist picker. The TMDB key stays on the server. */
export async function GET(request: NextRequest) {
	const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 100)
	if (!q) return Response.json({ results: [] })
	try {
		const page = await searchMovies(q)
		return Response.json(
			{ results: page.results.slice(0, 12) },
			{ headers: { 'Cache-Control': 'private, max-age=300' } },
		)
	} catch {
		return Response.json({ error: 'unavailable' }, { status: 503 })
	}
}
