import { describe, expect, it } from 'vitest'
import { computeStats, entriesForShelf, formatHours, sortEntries } from './stats'
import { LibraryEntry } from './types'

const ts = (ms: number) => ({ toMillis: () => ms }) as unknown as LibraryEntry['updatedAt']

const entry = (over: Partial<LibraryEntry>): LibraryEntry => ({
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
	updatedAt: ts(0),
	watchedAt: null,
	...over,
})

const library = [
	entry({ movieId: 'tt1', title: 'Arrival', status: 'watched', genres: ['Sci-Fi', 'Drama'], runtime: 116, updatedAt: ts(3) }),
	entry({ movieId: 'tt2', title: 'Heat', status: 'rewatch', genres: ['Crime', 'Drama'], runtime: 170, favorite: true, updatedAt: ts(1) }),
	entry({ movieId: 'tt3', title: 'Coco', status: 'want', genres: ['Animation'], updatedAt: ts(2) }),
	entry({ movieId: 'tt4', title: 'Alien', status: null, favorite: true, genres: ['Horror'], updatedAt: ts(4) }),
]

describe('computeStats', () => {
	it('counts watched (including rewatch), watchlist and favourites', () => {
		const s = computeStats(library)
		expect(s.watched).toBe(2)
		expect(s.watchlist).toBe(1)
		expect(s.favorites).toBe(2)
		expect(s.minutesWatched).toBe(286)
		expect(s.topGenre).toBe('Drama')
	})

	it('handles an empty library', () => {
		expect(computeStats([])).toEqual({ watched: 0, watchlist: 0, watching: 0, favorites: 0, minutesWatched: 0, topGenre: null })
	})
})

describe('shelves and sorting', () => {
	it('filters favourites separately from status', () => {
		expect(entriesForShelf(library, 'favorites').map(e => e.title)).toEqual(['Heat', 'Alien'])
		expect(entriesForShelf(library, 'want').map(e => e.title)).toEqual(['Coco'])
	})
	it('sorts by recent update and by title', () => {
		expect(sortEntries(library, 'recent').map(e => e.title)).toEqual(['Alien', 'Arrival', 'Coco', 'Heat'])
		expect(sortEntries(library, 'title').map(e => e.title)).toEqual(['Alien', 'Arrival', 'Coco', 'Heat'])
	})
	it('formats hours', () => {
		expect(formatHours(0)).toBe('0 h')
		expect(formatHours(286)).toBe('4.8 h')
		expect(formatHours(1200)).toBe('20 h')
	})
})
