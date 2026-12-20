import { getBackdropImage, getSmallPosterImage } from '@/api/config'
import { IMovie } from '@/types/movie-types'

/**
 * The small, stable slice of a movie we keep alongside user data (library entries, recently viewed).
 * Keeping it denormalised means dashboards, profiles and statistics render from one Firestore query
 * with no extra catalog calls. The IMDb id is the canonical movie id across YTS and TMDB.
 */
export interface MovieSnapshot {
	movieId: string
	slug: string
	title: string
	year: number | null
	poster: string
	backdrop: string
	genres: string[]
	runtime: number
	language: string
	rating: number | null
}

/** A TMDB movie as returned by /movie/{id}, /trending and /movie/upcoming. */
export interface TmdbMovieLike {
	id: number
	title: string
	release_date?: string
	poster_path?: string | null
	backdrop_path?: string | null
	vote_average?: number
	original_language?: string
	runtime?: number | null
	genres?: { id: number; name: string }[]
	imdb_id?: string | null
}

export const IMDB_ID = /^tt\d{5,10}$/

export const isImdbId = (value: unknown): value is string => typeof value === 'string' && IMDB_ID.test(value)

export const slugify = (title: string, year?: number | null) =>
	[title, year]
		.filter(Boolean)
		.join(' ')
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '') || 'movie'

export const movieHref = (movie: Pick<MovieSnapshot, 'slug' | 'movieId'>) =>
	`/movie/${movie.slug}?id=${movie.movieId}`

/** TMDB items (trending, upcoming) only know their TMDB id; /title/[id] resolves it to an IMDb id. */
export const tmdbTitleHref = (tmdbId: number) => `/title/${tmdbId}`

const yearOf = (date?: string) => {
	const year = Number(date?.slice(0, 4))
	return Number.isFinite(year) && year > 1800 ? year : null
}

export const snapshotFromYts = (movie: IMovie): MovieSnapshot => ({
	movieId: movie.imdb_code,
	slug: movie.slug || slugify(movie.title_english || movie.title, movie.year),
	title: movie.title_english || movie.title,
	year: movie.year || null,
	poster: movie.large_cover_image || movie.medium_cover_image || '',
	backdrop: movie.background_image_original || movie.background_image || '',
	genres: movie.genres ?? [],
	runtime: movie.runtime > 0 ? movie.runtime : 0,
	language: movie.language || '',
	rating: movie.rating > 0 ? movie.rating : null,
})

export const snapshotFromTmdb = (movie: TmdbMovieLike, imdbId: string): MovieSnapshot => {
	const year = yearOf(movie.release_date)
	return {
		movieId: imdbId,
		slug: slugify(movie.title, year),
		title: movie.title,
		year,
		poster: getSmallPosterImage(movie.poster_path),
		backdrop: getBackdropImage(movie.backdrop_path),
		genres: (movie.genres ?? []).map(g => g.name),
		runtime: movie.runtime && movie.runtime > 0 ? movie.runtime : 0,
		language: movie.original_language ?? '',
		rating: movie.vote_average && movie.vote_average > 0 ? Math.round(movie.vote_average * 10) / 10 : null,
	}
}

/** YTS backdrops are small and blurred. When TMDB knows the movie, use its full-size backdrop instead. */
export const withTmdbBackdrop = (snapshot: MovieSnapshot, backdropPath?: string | null): MovieSnapshot => {
	const sharp = getBackdropImage(backdropPath)
	return sharp ? { ...snapshot, backdrop: sharp } : snapshot
}

export const isLowQualityBackdrop = (url: string) => !url || url.includes('yts.')
