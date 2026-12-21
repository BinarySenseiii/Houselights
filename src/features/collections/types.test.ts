import { describe, expect, it } from 'vitest'
import { coverFrom, moveItem, roleIn, validateTitle } from './types'

const items = [
	{ movieId: 'tt3', order: 30, poster: 'c' },
	{ movieId: 'tt1', order: 10, poster: 'a' },
	{ movieId: 'tt2', order: 20, poster: '' },
	{ movieId: 'tt4', order: 40, poster: 'd' },
	{ movieId: 'tt5', order: 50, poster: 'e' },
	{ movieId: 'tt6', order: 60, poster: 'f' },
]

describe('collections', () => {
	it('builds the cover from the first four posters in order, skipping missing ones', () => {
		expect(coverFrom(items)).toEqual(['a', 'c', 'd', 'e'])
	})
	it('swaps an item with its neighbour and refuses to move past either end', () => {
		expect(moveItem(items, 'tt2', -1)).toEqual([
			{ movieId: 'tt2', order: 10 },
			{ movieId: 'tt1', order: 20 },
		])
		expect(moveItem(items, 'tt1', -1)).toBeNull()
		expect(moveItem(items, 'tt6', 1)).toBeNull()
	})
	it('still swaps items that share an order value', () => {
		const tied = [
			{ movieId: 'a', order: 5 },
			{ movieId: 'b', order: 5 },
		]
		const moves = moveItem(tied, 'a', 1)!
		expect(moves.find(m => m.movieId === 'a')!.order).toBeGreaterThan(moves.find(m => m.movieId === 'b')!.order)
	})
	it('works out the viewer’s role', () => {
		const c = { ownerUid: 'o', collaborators: ['c'] }
		expect(roleIn(c, 'o')).toBe('owner')
		expect(roleIn(c, 'c')).toBe('collaborator')
		expect(roleIn(c, 'x')).toBe('viewer')
		expect(roleIn(c, undefined)).toBe('viewer')
	})
	it('requires a name of up to 80 characters', () => {
		expect(validateTitle('  ')).not.toBeNull()
		expect(validateTitle('x'.repeat(81))).not.toBeNull()
		expect(validateTitle('Heist films')).toBeNull()
	})
})
