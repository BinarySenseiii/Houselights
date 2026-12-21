import { describe, expect, it } from 'vitest'
import { averageRating, buildThreads, sortReviews } from './sort'
import { ratingToStars, starsToRating, validateRating, validateReply } from './validation'

const at = (ms: number) => ({ toMillis: () => ms })

describe('sortReviews', () => {
	const reviews = [
		{ id: 'a', createdAt: at(1), rating: 6, likeCount: 5, helpfulCount: 0 },
		{ id: 'b', createdAt: at(3), rating: 9, likeCount: 1, helpfulCount: 4 },
		{ id: 'c', createdAt: at(2), rating: 3, likeCount: 5, helpfulCount: 1 },
		{ id: 'pending', createdAt: null, rating: 7, likeCount: 0, helpfulCount: 0 },
	]
	const ids = (sort: Parameters<typeof sortReviews>[1]) => sortReviews(reviews, sort).map(r => r.id)

	it('puts a review still being saved first when sorting by newest', () => {
		expect(ids('newest')).toEqual(['pending', 'b', 'c', 'a'])
	})
	it('breaks like ties by newest', () => {
		expect(ids('liked')).toEqual(['c', 'a', 'b', 'pending'])
	})
	it('sorts by helpful votes, rating high and low', () => {
		expect(ids('helpful')[0]).toBe('b')
		expect(ids('highest')).toEqual(['b', 'pending', 'a', 'c'])
		expect(ids('lowest')).toEqual(['c', 'a', 'pending', 'b'])
	})
	it('does not change the input order', () => {
		sortReviews(reviews, 'oldest')
		expect(reviews[0].id).toBe('a')
	})
})

describe('buildThreads', () => {
	const r = (id: string, parentId: string | null, t: number) => ({ id, parentId, createdAt: at(t) })

	it('keeps replies two levels deep, folding deeper replies into the thread', () => {
		const threads = buildThreads([r('x', null, 1), r('y', 'x', 2), r('z', 'y', 3), r('w', null, 4)])
		expect(threads.map(t => t.reply.id)).toEqual(['x', 'w'])
		expect(threads[0].children.map(c => c.id)).toEqual(['y', 'z'])
	})
	it('shows a reply whose parent was removed as its own thread', () => {
		expect(buildThreads([r('orphan', 'gone', 1)]).map(t => t.reply.id)).toEqual(['orphan'])
	})
})

describe('ratings', () => {
	it('averages only valid ratings to one decimal place', () => {
		expect(averageRating([8, 9, null, 10, 0, 11])).toEqual({ average: 9, count: 3 })
		expect(averageRating([7, 8])).toEqual({ average: 7.5, count: 2 })
		expect(averageRating([])).toEqual({ average: null, count: 0 })
	})
	it('maps five half-stars to 1–10 and back', () => {
		expect(starsToRating(4.5)).toBe(9)
		expect(ratingToStars(3)).toBe(1.5)
	})
	it('validates ratings and replies', () => {
		expect(validateRating(null)).not.toBeNull()
		expect(validateRating(10)).toBeNull()
		expect(validateRating(11)).not.toBeNull()
		expect(validateReply('   ')).not.toBeNull()
		expect(validateReply('Good point')).toBeNull()
	})
})
