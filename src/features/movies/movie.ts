/**
 * Movies as Houselights shows them: TMDB's data trimmed to what the pages use. Shared by the server (which
 * fetches) and the browser (which renders and suggests).
 */

export interface MovieSummary {
	id: number
	title: string
	year: number | null
	releaseDate: string | null
	overview: string
	posterPath: string | null
	backdropPath: string | null
	/** TMDB's 0–10 audience score. */
	rating: number
	voteCount: number
	genreIds: number[]
}

export interface Genre {
	id: number
	name: string
}

export interface CastMember {
	id: number
	name: string
	character: string
	profilePath: string | null
}

export interface WatchProvider {
	id: number
	name: string
	logoPath: string | null
}

export interface RegionProviders {
	link: string
	stream: WatchProvider[]
	rent: WatchProvider[]
	buy: WatchProvider[]
}

export interface MovieDetails extends MovieSummary {
	tagline: string
	runtime: number | null
	genres: Genre[]
	cast: CastMember[]
	directors: string[]
	/** A YouTube key for the official trailer, if TMDB has one. */
	trailerKey: string | null
	/** Where to watch, by two-letter region code (JustWatch data via TMDB). */
	providers: Record<string, RegionProviders>
	similar: MovieSummary[]
	imdbId: string | null
}

export interface MoviePage {
	results: MovieSummary[]
	page: number
	totalPages: number
}

export type MovieListKind = 'trending-day' | 'trending-week' | 'popular' | 'top-rated' | 'now-playing' | 'upcoming'

export const MOVIE_LISTS: { kind: MovieListKind; label: string; blurb: string }[] = [
	{ kind: 'trending-week', label: 'Trending this week', blurb: 'What everyone’s watching right now.' },
	{ kind: 'now-playing', label: 'In cinemas', blurb: 'Out now on the big screen.' },
	{ kind: 'popular', label: 'Popular', blurb: 'Crowd-pleasers for any group.' },
	{ kind: 'top-rated', label: 'All-time greats', blurb: 'The best-rated films on TMDB.' },
	{ kind: 'upcoming', label: 'Coming soon', blurb: 'Put a date in the diary.' },
]

export const isMovieListKind = (value: unknown): value is MovieListKind =>
	typeof value === 'string' &&
	['trending-day', 'trending-week', 'popular', 'top-rated', 'now-playing', 'upcoming'].includes(value)

// --- Images ----------------------------------------------------------------------------------------------------

const IMAGE_BASE = 'https://image.tmdb.org/t/p'
export type PosterSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780'
export type BackdropSize = 'w300' | 'w780' | 'w1280' | 'original'

export const posterUrl = (path: string | null, size: PosterSize = 'w342') =>
	path ? `${IMAGE_BASE}/${size}${path}` : null
export const backdropUrl = (path: string | null, size: BackdropSize = 'w1280') =>
	path ? `${IMAGE_BASE}/${size}${path}` : null
export const profileUrl = (path: string | null) => (path ? `${IMAGE_BASE}/w185${path}` : null)
export const logoUrl = (path: string | null) => (path ? `${IMAGE_BASE}/w92${path}` : null)

// --- Formatting ------------------------------------------------------------------------------------------------

export const formatRuntime = (minutes: number | null) => {
	if (!minutes) return null
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	return h ? `${h}h ${m}m` : `${m}m`
}

/** "7.8" with one decimal, or null when too few people have rated it to mean anything. */
export const formatRating = (rating: number, voteCount: number) =>
	voteCount >= 10 && rating > 0 ? rating.toFixed(1) : null

export const yearOf = (date: string | null | undefined) => {
	const y = date ? Number(date.slice(0, 4)) : NaN
	return Number.isInteger(y) && y > 1800 ? y : null
}

export const movieHref = (id: number | string) => `/movies/${id}`
