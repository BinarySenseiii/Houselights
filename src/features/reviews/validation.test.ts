import { describe, expect, it } from 'vitest'
import { validateReview } from './validation'

describe('validateReview', () => {
	it('requires 10 to 4000 characters, ignoring surrounding spaces', () => {
		expect(validateReview('   long enough ')).toBeNull()
		expect(validateReview('short')).toMatch(/at least 10/)
		expect(validateReview('x'.repeat(4001))).toMatch(/under 4000/)
	})
})
