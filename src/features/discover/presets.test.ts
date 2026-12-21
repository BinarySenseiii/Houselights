import { describe, expect, it } from 'vitest'
import { excludeListed, latestFavourite, latestWatched, rankByQuality, tasteGenres } from '../recommendations/seeds'
import { withFilters } from './filters'
import { tmdbGenreId } from './genres'
import { CURATED, DECADES, MOODS, pickRandom, presetFor, roulettePage } from './presets'

const t = (ms: number) => ({ toMillis: () => ms })
const entry = (over: Record<string, unknown>) =>
	({
		movieId: 'tt0000001',
		slug: 'x',
		title: 'X',
		year: 2000,
		poster: '',
		backdrop: '',
		genres: [],
		runtime: 100,
		language: 'en',
		rating: 7,
		status: null,
		favorite: false,
		userRating: null,
		addedAt: null,
		updatedAt: t(1),
		watchedAt: null,
		...over,
	}) as never

describe('presets', () => {
	it('recognises a preset only when its filters are unchanged', () => {
		expect(presetFor(CURATED[0].filters)?.id).toBe('hidden-gems')
		expect(presetFor({ ...CURATED[0].filters, minRating: 8 })).toBeUndefined()
		expect(presetFor(withFilters({}))).toBeUndefined()
	})
	it('has unique ids and decades that cover ten years', () => {
		const ids = [...CURATED, ...MOODS, ...DECADES].map(p => p.id)
		expect(new Set(ids).size).toBe(ids.length)
		DECADES.forEach(d => expect((d.filters.yearTo ?? 0) - (d.filters.yearFrom ?? 0)).toBe(9))
	})
	it('keeps roulette near the top pages and picks within range', () => {
		expect(roulettePage(500, () => 0.999)).toBe(25)
		expect(roulettePage(3, () => 0.999)).toBe(3)
		expect(roulettePage(0, () => 0.5)).toBe(1)
		expect(pickRandom([1, 2, 3], () => 0.99)).toBe(3)
		expect(pickRandom([], () => 0.5)).toBeUndefined()
	})
})

describe('recommendation seeds', () => {
	const entries = [
		entry({ movieId: 'tt1', title: 'Old', status: 'watched', watchedAt: t(10), genres: ['Drama'] }),
		entry({ movieId: 'tt2', title: 'New', status: 'watched', watchedAt: t(20), genres: ['Sci-Fi', 'Drama'] }),
		entry({ movieId: 'tt3', title: 'Fav', favorite: true, updatedAt: t(30), genres: ['Sci-Fi'] }),
		entry({ movieId: 'tt4', title: 'Later', status: 'want', genres: ['Horror'] }),
	]
	it('picks the latest watched and the latest other favourite', () => {
		expect(latestWatched(entries)?.movieId).toBe('tt2')
		expect(latestFavourite(entries, 'tt2')?.movieId).toBe('tt3')
	})
	it('weights favourites double and ignores the watchlist', () => {
		expect(tasteGenres(entries)).toEqual([878, 18])
	})
	it('maps YTS genre names onto TMDB ids', () => {
		expect(tmdbGenreId('Sci-Fi')).toBe(878)
		expect(tmdbGenreId('Biography')).toBeNull()
	})
	it('ranks well-voted ratings above thinly voted ones', () => {
		const ranked = rankByQuality([
			{ id: 'thin', vote_average: 9, vote_count: 12 },
			{ id: 'solid', vote_average: 7.8, vote_count: 20000 },
			{ id: 'weak', vote_average: 5.5, vote_count: 40000 },
		])
		expect(ranked.map(r => r.id)).toEqual(['solid', 'weak', 'thin'])
	})
	it('drops movies already in the library, allowing a year off by one', () => {
		const items = [
			{ title: 'Amélie', release_date: '2001-04-25' },
			{ title: 'Heat', release_date: '1995-12-15' },
		]
		const listed = [entry({ title: 'Amelie', year: 2002 })]
		expect(excludeListed(items, listed).map(i => i.title)).toEqual(['Heat'])
	})
})
