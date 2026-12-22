import { describe, expect, it } from 'vitest'
import { createRateLimiter } from './rate-limit'

describe('createRateLimiter', () => {
	it('allows up to the limit per key within the window, then lets more through once it passes', () => {
		const take = createRateLimiter({ limit: 2, windowMs: 1000 })
		expect(take('a', 0)).toBe(true)
		expect(take('a', 100)).toBe(true)
		expect(take('a', 200)).toBe(false)
		expect(take('b', 200)).toBe(true)
		expect(take('a', 1001)).toBe(true)
	})
})
