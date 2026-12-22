import { describe, expect, it } from 'vitest'
import { combineDateTime, leaders, phaseOf, pickRandom, splitDateTime, tallyVotes, validateNight } from './logic'

describe('movie night votes', () => {
	it('tallies votes for shortlisted movies only', () => {
		const counts = tallyVotes(['1', '2', '3'], [{ tmdbId: '1' }, { tmdbId: '2' }, { tmdbId: '2' }, { tmdbId: '9' }])
		expect(Object.fromEntries(counts)).toEqual({ '1': 1, '2': 2, '3': 0 })
		expect(leaders(counts)).toEqual(['2'])
	})
	it('reports ties and no leader without votes', () => {
		expect(leaders(tallyVotes(['1', '2'], [{ tmdbId: '1' }, { tmdbId: '2' }]))).toEqual(['1', '2'])
		expect(leaders(tallyVotes(['1', '2'], []))).toEqual([])
	})
	it('picks at random from the given list', () => {
		expect(pickRandom(['a', 'b', 'c'], () => 0.99)).toBe('c')
		expect(pickRandom([], () => 0.5)).toBeNull()
	})
})

describe('movie night dates', () => {
	it('splits a date into day and time and joins it back', () => {
		const d = new Date(2026, 11, 24, 9, 5)
		const { day, time } = splitDateTime(d)
		expect(day).toEqual(new Date(2026, 11, 24))
		expect(time).toBe('09:05')
		expect(combineDateTime(day, time)).toEqual(d)
		expect(splitDateTime(null)).toEqual({ day: null, time: '' })
	})
	it('needs a day, and falls back to 8pm without a time', () => {
		const day = new Date(2026, 11, 24)
		expect(combineDateTime(null, '21:30')).toBeNull()
		expect(combineDateTime(day, '')).toEqual(new Date(2026, 11, 24, 20, 0))
		expect(combineDateTime(day, '25:00')).toBeNull()
	})
	it('is past four hours after it starts', () => {
		const start = new Date(2026, 11, 24, 20)
		expect(phaseOf(null)).toBe('planning')
		expect(phaseOf(start, new Date(2026, 11, 24, 23))).toBe('upcoming')
		expect(phaseOf(start, new Date(2026, 11, 25, 1))).toBe('past')
	})
	it('validates the name', () => {
		expect(validateNight('  ', '').title).toBeTruthy()
		expect(validateNight('Friday horror', '').title).toBeUndefined()
	})
})
