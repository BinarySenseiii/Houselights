import { describe, expect, it } from 'vitest'
import { isAllowedTmdbPath } from './tmdb'

describe('isAllowedTmdbPath', () => {
	it('allows catalog paths', () => {
		expect(isAllowedTmdbPath(['movie', 'tt0816692', 'credits'])).toBe(true)
		expect(isAllowedTmdbPath(['trending', 'movie', 'week'])).toBe(true)
		expect(isAllowedTmdbPath(['search', 'keyword'])).toBe(true)
		expect(isAllowedTmdbPath(['company', '420'])).toBe(true)
	})
	it('refuses account endpoints and path tricks', () => {
		expect(isAllowedTmdbPath(['account', '1'])).toBe(false)
		expect(isAllowedTmdbPath(['movie', '..', 'account'])).toBe(false)
		expect(isAllowedTmdbPath([])).toBe(false)
	})
})
