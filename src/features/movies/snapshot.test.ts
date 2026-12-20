import { describe, expect, it } from 'vitest'
import { isImdbId, movieHref, slugify, snapshotFromTmdb, snapshotFromYts } from './snapshot'
import { IMovie } from '@/types/movie-types'

const yts = {
	imdb_code: 'tt0816692',
	slug: 'interstellar-2014',
	title: 'Interstellar',
	title_english: 'Interstellar',
	year: 2014,
	large_cover_image: 'https://yts.pw/large.jpg',
	medium_cover_image: 'https://yts.pw/medium.jpg',
	background_image_original: 'https://yts.pw/bg.jpg',
	background_image: '',
	genres: ['Adventure', 'Drama', 'Sci-Fi'],
	runtime: 169,
	language: 'en',
	rating: 8.7,
} as unknown as IMovie

describe('snapshotFromYts', () => {
	it('keeps the IMDb id as the canonical movie id', () => {
		const s = snapshotFromYts(yts)
		expect(s.movieId).toBe('tt0816692')
		expect(s.poster).toBe('https://yts.pw/large.jpg')
		expect(movieHref(s)).toBe('/movie/interstellar-2014?id=tt0816692')
	})

	it('drops a zero runtime and rating instead of inventing values', () => {
		const s = snapshotFromYts({ ...yts, runtime: 0, rating: 0 } as IMovie)
		expect(s.runtime).toBe(0)
		expect(s.rating).toBeNull()
	})
})

describe('snapshotFromTmdb', () => {
	it('builds image URLs and handles missing images', () => {
		const s = snapshotFromTmdb(
			{ id: 1, title: 'Dune: Part Two', release_date: '2024-02-27', poster_path: '/p.jpg', backdrop_path: null, vote_average: 8.153 },
			'tt15239678',
		)
		expect(s.year).toBe(2024)
		expect(s.slug).toBe('dune-part-two-2024')
		expect(s.poster).toBe('https://image.tmdb.org/t/p/w342/p.jpg')
		expect(s.backdrop).toBe('')
		expect(s.rating).toBe(8.2)
	})
})

describe('slugify and isImdbId', () => {
	it('slugifies accents and punctuation', () => {
		expect(slugify('Amélie!', 2001)).toBe('amelie-2001')
		expect(slugify('???')).toBe('movie')
	})
	it('accepts only IMDb ids', () => {
		expect(isImdbId('tt0816692')).toBe(true)
		expect(isImdbId('tmdb-123')).toBe(false)
		expect(isImdbId(undefined)).toBe(false)
	})
})
