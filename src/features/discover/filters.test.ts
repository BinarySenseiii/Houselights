import { describe, expect, it } from 'vitest'
import { EMPTY_FILTERS, countActive, filtersToQuery, filtersToTmdbParams, parseFilters, withFilters } from './filters'

const now = new Date('2026-12-20T00:00:00Z')

describe('discover filters', () => {
	it('reads a full query and writes the same query back', () => {
		const query = {
			genres: '878,18',
			gmode: 'any',
			from: '1990',
			to: '2009',
			rating: '7.5',
			rmin: '90',
			rmax: '150',
			lang: 'en',
			country: 'gb',
			cast: '6193',
			crew: '525',
			company: '420',
			keywords: '4565',
			sort: 'vote_average.desc',
		}
		const f = parseFilters(query, now)
		expect(f.country).toBe('GB')
		expect(filtersToQuery(f)).toEqual({ ...query, country: 'GB' })
	})

	it('ignores junk and swaps reversed ranges', () => {
		const f = parseFilters({ genres: 'abc,12,-3,12', from: '2020', to: '1999', rating: '99', lang: 'english', sort: 'evil', rmin: '200', rmax: '60' }, now)
		expect(f.genres).toEqual([12])
		expect([f.yearFrom, f.yearTo]).toEqual([1999, 2020])
		expect([f.runtimeMin, f.runtimeMax]).toEqual([60, 200])
		expect(f.minRating).toBeNull()
		expect(f.language).toBeNull()
		expect(f.sort).toBe('popularity.desc')
	})

	it('leaves defaults out of the URL', () => {
		expect(filtersToQuery(EMPTY_FILTERS)).toEqual({})
		expect(filtersToQuery(withFilters({ genres: [27], genreMode: 'any' }))).toEqual({ genres: '27' })
	})

	it('builds TMDB parameters, joining genres by AND or OR', () => {
		expect(filtersToTmdbParams(withFilters({ genres: [28, 12] })).with_genres).toBe('28,12')
		expect(filtersToTmdbParams(withFilters({ genres: [28, 12], genreMode: 'any' })).with_genres).toBe('28|12')
		const p = filtersToTmdbParams(withFilters({ yearFrom: 1980, yearTo: 1989, language: 'fr', cast: [1, 2] }), 3)
		expect(p).toMatchObject({
			'primary_release_date.gte': '1980-01-01',
			'primary_release_date.lte': '1989-12-31',
			with_original_language: 'fr',
			with_cast: '1,2',
			page: 3,
			include_adult: false,
		})
	})

	it('adds a vote floor when rating matters, unless one is set', () => {
		expect(filtersToTmdbParams(withFilters({ sort: 'vote_average.desc' }))['vote_count.gte']).toBe(200)
		expect(filtersToTmdbParams(withFilters({ minRating: 7, minVotes: 50 }))['vote_count.gte']).toBe(50)
		expect(filtersToTmdbParams(EMPTY_FILTERS)['vote_count.gte']).toBeUndefined()
	})

	it('keeps unreleased films out of rating-based results', () => {
		expect(filtersToTmdbParams(withFilters({ minRating: 7 }))['primary_release_date.lte']).toMatch(/^\d{4}-\d{2}-\d{2}$/)
		expect(filtersToTmdbParams(withFilters({ minRating: 7, yearTo: 1999 }))['primary_release_date.lte']).toBe('1999-12-31')
		expect(filtersToTmdbParams(EMPTY_FILTERS)['primary_release_date.lte']).toBeUndefined()
	})

	it('caps the page at TMDB’s limit', () => {
		expect(filtersToTmdbParams(EMPTY_FILTERS, 9999).page).toBe(500)
	})

	it('counts active filters, not the sort', () => {
		expect(countActive(withFilters({ genres: [1], yearFrom: 1990, sort: 'revenue.desc' }))).toBe(2)
	})
})
