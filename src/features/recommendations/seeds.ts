import { tmdbGenreId } from '@/features/discover/genres'
import { LibraryEntry } from '@/features/library/types'

const millis = (t: { toMillis(): number } | null | undefined) => (t ? t.toMillis() : 0)

const isWatched = (e: LibraryEntry) => e.status === 'watched' || e.status === 'rewatch'

/** The most recently watched movie, for "Because you watched". */
export const latestWatched = (entries: LibraryEntry[]) =>
	entries.filter(isWatched).sort((a, b) => millis(b.watchedAt ?? b.updatedAt) - millis(a.watchedAt ?? a.updatedAt))[0]

/** The most recent favourite that isn't already the watched seed, for "Because you liked". */
export const latestFavourite = (entries: LibraryEntry[], exclude?: string) =>
	entries
		.filter(e => e.favorite && e.movieId !== exclude)
		.sort((a, b) => millis(b.updatedAt) - millis(a.updatedAt))[0]

/**
 * Genre ids for "Your next favourite": the genres that come up most across watched movies and
 * favourites (favourites count double), at most two so the blend stays recognisable.
 */
export const tasteGenres = (entries: LibraryEntry[], max = 2): number[] => {
	const weights = new Map<number, number>()
	for (const e of entries) {
		const weight = (e.favorite ? 2 : 0) + (isWatched(e) ? 1 : 0)
		if (!weight) continue
		for (const g of e.genres) {
			const id = tmdbGenreId(g)
			if (id) weights.set(id, (weights.get(id) ?? 0) + weight)
		}
	}
	return Array.from(weights.entries())
		.sort((a, b) => b[1] - a[1] || a[0] - b[0])
		.slice(0, max)
		.map(([id]) => id)
}

const norm = (title: string) =>
	title
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '')

/**
 * TMDB list items carry TMDB ids and the library stores IMDb ids, so already-listed movies are
 * matched on title and year instead. A year off by one still matches: release dates differ by country.
 */
export const excludeListed = <T extends { title: string; release_date?: string }>(items: T[], entries: LibraryEntry[]) => {
	const known = entries.map(e => ({ title: norm(e.title), year: e.year }))
	return items.filter(item => {
		const title = norm(item.title)
		const year = Number(item.release_date?.slice(0, 4)) || null
		return !known.some(k => k.title === title && (!k.year || !year || Math.abs(k.year - year) <= 1))
	})
}

/**
 * TMDB's recommendation order mixes in weak matches. Re-rank by rating, discounted when few people
 * voted, so a 7.8 from 20,000 votes beats a 9.0 from 12.
 */
export const qualityScore = (item: { vote_average: number; vote_count?: number }) =>
	item.vote_average * Math.min(1, Math.log10((item.vote_count ?? 0) + 1) / 4)

export const rankByQuality = <T extends { vote_average: number; vote_count?: number }>(items: T[]) =>
	[...items].sort((a, b) => qualityScore(b) - qualityScore(a))
