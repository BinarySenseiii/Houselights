import { describe, expect, it } from 'vitest'
import { computeInsights, computeWrapped, decadeOf, topWithOther, watchedByMonth } from './insights'

const at = (iso: string) => {
	const d = new Date(iso)
	return { toDate: () => d, toMillis: () => d.getTime() }
}
const e = (over: Record<string, unknown>) =>
	({
		movieId: 'tt1',
		slug: 's',
		title: 'T',
		year: 2000,
		poster: '',
		backdrop: '',
		genres: [],
		runtime: 100,
		language: 'en',
		rating: 7,
		status: 'watched',
		favorite: false,
		userRating: null,
		addedAt: null,
		updatedAt: null,
		watchedAt: at('2026-03-10T12:00:00'),
		...over,
	}) as never

const library = [
	e({ movieId: 'a', title: 'Alpha', genres: ['Drama', 'Crime'], runtime: 160, year: 1994, rating: 9, watchedAt: at('2026-03-01T12:00:00') }),
	e({ movieId: 'b', title: 'Beta', genres: ['Drama'], runtime: 90, year: 2001, rating: 7, favorite: true, watchedAt: at('2026-03-20T12:00:00') }),
	e({ movieId: 'c', title: 'Gamma', genres: ['Comedy'], runtime: 0, year: 1999, rating: null, language: 'fr', watchedAt: at('2025-11-05T12:00:00') }),
	e({ movieId: 'd', title: 'Delta', status: 'want', genres: ['Horror'], watchedAt: null }),
]

describe('insights', () => {
	it('counts only watched movies and averages known ratings', () => {
		const i = computeInsights(library)
		expect(i.watched).toBe(3)
		expect(i.minutes).toBe(250)
		expect(i.favourites).toBe(1)
		expect(i.averageRating).toBe(8)
		expect(i.genres[0]).toEqual({ label: 'Drama', value: 2 })
		expect(i.decades.map(d => d.label)).toEqual(['1990s', '2000s'])
		expect(i.languages.map(l => l.label)).toEqual(['English', 'French'])
		expect(i.longest?.title).toBe('Alpha')
		expect(i.shortest?.title).toBe('Beta')
		expect(i.years).toEqual([2026, 2025])
	})

	it('folds the tail into Other', () => {
		const counts = [5, 4, 3, 2, 1].map((value, i) => ({ label: `g${i}`, value }))
		expect(topWithOther(counts, 3)).toEqual([
			{ label: 'g0', value: 5 },
			{ label: 'g1', value: 4 },
			{ label: 'Other', value: 6 },
		])
	})

	it('lists the last twelve months, including empty ones', () => {
		const months = watchedByMonth(library, new Date('2026-03-31T12:00:00'))
		expect(months).toHaveLength(12)
		expect(months[11]).toEqual({ label: 'Mar', value: 2 })
		expect(months[7]).toEqual({ label: 'Nov', value: 1 })
		expect(months[0].label).toBe('Apr')
	})

	it('builds one year’s Wrapped', () => {
		const w = computeWrapped(library, 2026)
		expect(w.watched.map(m => m.title)).toEqual(['Alpha', 'Beta'])
		expect(w.minutes).toBe(250)
		expect(w.topGenre).toBe('Drama')
		expect(w.busiestMonth).toBe('March')
		expect(w.highestRated?.title).toBe('Alpha')
		expect(w.first?.title).toBe('Alpha')
		expect(w.latest?.title).toBe('Beta')
		expect(w.favouritesThisYear.map(m => m.title)).toEqual(['Beta'])
		expect(computeWrapped(library, 2019).watched).toHaveLength(0)
	})

	it('names decades', () => {
		expect(decadeOf(1987)).toBe('1980s')
		expect(decadeOf(null)).toBeNull()
	})
})
