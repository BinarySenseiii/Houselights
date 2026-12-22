import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import {
	type CastMember,
	type Genre,
	type MovieDetails,
	type MovieListKind,
	type MoviePage,
	type MovieSummary,
	type RegionProviders,
	type WatchProvider,
	yearOf,
} from '@/features/movies/movie'
import { serverEnv } from './env'

/**
 * TMDB, called from the server only: the API key never reaches the browser. Lists and details are cached
 * for hours with Next.js `use cache`; searches for minutes.
 */

const BASE = 'https://api.themoviedb.org/3'

export class TmdbError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message)
	}
}

export const isTmdbConfigured = () => !!serverEnv.TMDB_API_KEY

type Raw = Record<string, unknown>

async function tmdb<T = Raw>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
	const key = serverEnv.TMDB_API_KEY
	if (!key) throw new TmdbError(503, 'TMDB_API_KEY is not set.')
	const query = new URLSearchParams({ api_key: key, language: 'en-US' })
	for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') query.set(k, String(v))
	const res = await fetch(`${BASE}${path}?${query}`, {
		headers: { accept: 'application/json' },
		signal: AbortSignal.timeout(8000),
	})
	if (!res.ok) throw new TmdbError(res.status, `TMDB ${path} failed with ${res.status}`)
	return (await res.json()) as T
}

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const path = (v: unknown) => (typeof v === 'string' && v.startsWith('/') ? v : null)

export const toSummary = (m: Raw): MovieSummary => ({
	id: num(m.id),
	title: str(m.title) || str(m.original_title) || 'Untitled',
	year: yearOf(str(m.release_date)),
	releaseDate: str(m.release_date) || null,
	overview: str(m.overview),
	posterPath: path(m.poster_path),
	backdropPath: path(m.backdrop_path),
	rating: num(m.vote_average),
	voteCount: num(m.vote_count),
	genreIds: Array.isArray(m.genre_ids)
		? (m.genre_ids as unknown[]).filter((g): g is number => typeof g === 'number')
		: [],
})

const toPage = (raw: Raw): MoviePage => ({
	results: (Array.isArray(raw.results) ? (raw.results as Raw[]) : [])
		.filter(m => num(m.id) > 0 && !m.adult)
		.map(toSummary),
	page: num(raw.page, 1),
	// TMDB refuses pages past 500.
	totalPages: Math.min(500, num(raw.total_pages, 1)),
})

const LIST_PATHS: Record<MovieListKind, string> = {
	'trending-day': '/trending/movie/day',
	'trending-week': '/trending/movie/week',
	popular: '/movie/popular',
	'top-rated': '/movie/top_rated',
	'now-playing': '/movie/now_playing',
	upcoming: '/movie/upcoming',
}

export async function getMovieList(kind: MovieListKind, page = 1): Promise<MoviePage> {
	'use cache'
	cacheLife('hours')
	cacheTag('tmdb', `tmdb-list-${kind}`)
	return toPage(await tmdb(LIST_PATHS[kind], { page }))
}

export async function getGenres(): Promise<Genre[]> {
	'use cache'
	cacheLife('days')
	cacheTag('tmdb')
	const raw = await tmdb<{ genres?: Raw[] }>('/genre/movie/list')
	return (raw.genres ?? []).map(g => ({ id: num(g.id), name: str(g.name) })).filter(g => g.id > 0 && g.name)
}

export async function discoverByGenre(genreId: number, page = 1): Promise<MoviePage> {
	'use cache'
	cacheLife('hours')
	cacheTag('tmdb')
	return toPage(
		await tmdb('/discover/movie', {
			with_genres: genreId,
			sort_by: 'popularity.desc',
			'vote_count.gte': 100,
			include_adult: 'false',
			page,
		}),
	)
}

export async function searchMovies(query: string, page = 1): Promise<MoviePage> {
	'use cache'
	cacheLife('minutes')
	cacheTag('tmdb')
	const q = query.trim().slice(0, 100)
	if (!q) return { results: [], page: 1, totalPages: 0 }
	return toPage(await tmdb('/search/movie', { query: q, include_adult: 'false', page }))
}

const toProviders = (list: unknown): WatchProvider[] =>
	(Array.isArray(list) ? (list as Raw[]) : []).map(p => ({
		id: num(p.provider_id),
		name: str(p.provider_name),
		logoPath: path(p.logo_path),
	}))

/** Full details with credits, trailer, where to watch and related films, in one TMDB request. Null if missing. */
export async function getMovie(id: number): Promise<MovieDetails | null> {
	'use cache'
	cacheLife('hours')
	cacheTag('tmdb', `tmdb-movie-${id}`)
	let raw: Raw
	try {
		raw = await tmdb(`/movie/${id}`, { append_to_response: 'credits,videos,watch/providers,recommendations,similar' })
	} catch (err) {
		if (err instanceof TmdbError && err.status === 404) return null
		throw err
	}
	if (raw.adult) return null
	const credits = (raw.credits ?? {}) as { cast?: Raw[]; crew?: Raw[] }
	const videos = ((raw.videos ?? {}) as { results?: Raw[] }).results ?? []
	const trailer =
		videos.find(v => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ??
		videos.find(v => v.site === 'YouTube' && v.type === 'Trailer') ??
		videos.find(v => v.site === 'YouTube' && v.type === 'Teaser')
	const regions = (((raw['watch/providers'] ?? {}) as { results?: Record<string, Raw> }).results ?? {}) as Record<
		string,
		Raw
	>
	const providers: Record<string, RegionProviders> = {}
	for (const [region, r] of Object.entries(regions)) {
		providers[region] = {
			link: str(r.link),
			stream: toProviders(r.flatrate),
			rent: toProviders(r.rent),
			buy: toProviders(r.buy),
		}
	}
	const cast: CastMember[] = (credits.cast ?? []).slice(0, 12).map(c => ({
		id: num(c.id),
		name: str(c.name),
		character: str(c.character),
		profilePath: path(c.profile_path),
	}))
	return {
		...toSummary({ ...raw, genre_ids: ((raw.genres as Raw[] | undefined) ?? []).map(g => g.id) }),
		tagline: str(raw.tagline),
		runtime: num(raw.runtime) || null,
		genres: ((raw.genres as Raw[] | undefined) ?? []).map(g => ({ id: num(g.id), name: str(g.name) })),
		cast,
		directors: (credits.crew ?? [])
			.filter(c => c.job === 'Director')
			.map(c => str(c.name))
			.slice(0, 3),
		trailerKey:
			trailer && typeof trailer.key === 'string' && /^[A-Za-z0-9_-]{11}$/.test(trailer.key) ? trailer.key : null,
		providers,
		// TMDB's recommendations (what viewers of this film also watched) are far closer than its keyword-based
		// "similar" list; similar is only the fallback for films too obscure to have recommendations.
		similar: (() => {
			const recommended = toPage((raw.recommendations ?? {}) as Raw).results
			return (recommended.length ? recommended : toPage((raw.similar ?? {}) as Raw).results).slice(0, 12)
		})(),
		imdbId: typeof raw.imdb_id === 'string' && /^tt\d+$/.test(raw.imdb_id) ? raw.imdb_id : null,
	}
}
