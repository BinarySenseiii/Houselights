import { getMovie } from '@/server/tmdb'

/** GET /api/movies/{id}: the few details the screening room needs (the trailer to play). */
export async function GET(_request: Request, { params }: { params: Promise<{ movieId: string }> }) {
	const id = Number((await params).movieId)
	if (!Number.isSafeInteger(id) || id <= 0) return Response.json({ error: 'not-found' }, { status: 404 })
	try {
		const movie = await getMovie(id)
		if (!movie) return Response.json({ error: 'not-found' }, { status: 404 })
		return Response.json({ id: movie.id, title: movie.title, trailerKey: movie.trailerKey })
	} catch {
		return Response.json({ error: 'unavailable' }, { status: 503 })
	}
}
