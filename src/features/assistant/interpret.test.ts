import { describe, expect, it } from 'vitest'
import { explain, interpret, toDiscoverParams } from './interpret'

const now = new Date(2026, 11, 21)
const labels = (text: string) => interpret(text, now).understood.map(u => u.label)

describe('interpret', () => {
	it('reads the example from the brief', () => {
		const i = interpret('I want a psychological thriller with an unexpected ending, released after 2015.', now)
		expect(i.genres).toEqual([53])
		expect(i.keywords).toEqual([{ label: 'Twist ending', names: ['plot twist', 'twist ending', 'surprise ending'] }])
		expect(i.yearFrom).toBe(2016)
		expect(labels('I want a psychological thriller with an unexpected ending, released after 2015.')).toEqual(['Twist ending', 'Thriller', 'After 2015'])
	})

	it('understands decades, runtime, language and quality', () => {
		const i = interpret('best korean crime movies from the 2000s under 2 hours', now)
		expect(i.genres).toEqual([80])
		expect([i.yearFrom, i.yearTo]).toEqual([2000, 2009])
		expect(i.runtimeMax).toBe(120)
		expect(i.language).toBe('ko')
		expect(i.minRating).toBe(7.5)
		expect(i.sort).toBe('vote_average.desc')
	})

	it('handles short decades, ranges and synonyms', () => {
		expect(interpret('a 90s rom-com', now)).toMatchObject({ yearFrom: 1990, yearTo: 1999, genres: [10749, 35] })
		expect(interpret('sci-fi between 1980 and 1995', now)).toMatchObject({ genres: [878], yearFrom: 1980, yearTo: 1995 })
		expect(interpret('scary movie before 2000', now)).toMatchObject({ genres: [27], yearTo: 1999 })
		expect(interpret('recent heist film', now)).toMatchObject({ keywords: [{ label: 'Heist' }], yearFrom: 2023 })
		expect(interpret('hidden gems', now)).toMatchObject({ minRating: 7, maxVotes: 1500 })
	})

	it('leaves out what it does not recognise', () => {
		const i = interpret('something my grandmother would enjoy', now)
		expect(i.understood).toEqual([])
		expect(i.genres).toEqual([])
	})

	it('does not read "space" inside other words or "ai" inside words', () => {
		expect(interpret('a spacious drama about mail carriers', now).keywords).toEqual([])
	})
})

describe('toDiscoverParams', () => {
	it('builds TMDB filters and never asks for unreleased films', () => {
		const p = toDiscoverParams(interpret('thriller after 2015 under 100 minutes', now), [[275311, 326438], []], 1, now)
		expect(p).toMatchObject({
			with_genres: '53',
			with_keywords: '275311|326438',
			'vote_average.gte': 6,
			'primary_release_date.gte': '2016-01-01',
			'with_runtime.lte': 100,
		})
		expect(p['primary_release_date.lte']).toBe(now.toISOString().slice(0, 10))
		expect(toDiscoverParams(interpret('90s action', now), [], 1, now)['primary_release_date.lte']).toBe('1999-12-31')
	})
})

describe('explain', () => {
	it('says which filters a movie passed', () => {
		const i = interpret('korean thriller after 2015', now)
		expect(explain({ genre_ids: [53, 18], release_date: '2019-05-30', vote_average: 8.5, vote_count: 18000 }, i, ['Twist ending'])).toBe(
			'Thriller · tagged twist ending · released 2019 · in Korean · rated 8.5 by 18,000 TMDB users',
		)
	})
})
