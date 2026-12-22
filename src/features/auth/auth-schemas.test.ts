import { describe, expect, it } from 'vitest'
import { signInSchema, signUpSchema } from './auth-schemas'
import { safeNextPath } from './session-cookie'

describe('sign-up validation', () => {
	const valid = { name: 'Faisal', username: 'Faisal_T', email: 'faisal@example.com', password: 'popcorn42' }

	it('accepts a good sign-up and lowercases the username', () => {
		const result = signUpSchema.safeParse(valid)
		expect(result.success).toBe(true)
		expect(result.data?.username).toBe('faisal_t')
	})

	it('needs a letter and a number in the password', () => {
		expect(signUpSchema.safeParse({ ...valid, password: 'popcornpopcorn' }).success).toBe(false)
		expect(signUpSchema.safeParse({ ...valid, password: '12345678' }).success).toBe(false)
		expect(signUpSchema.safeParse({ ...valid, password: 'pop1' }).success).toBe(false)
	})

	it('rejects reserved and malformed usernames', () => {
		expect(signUpSchema.safeParse({ ...valid, username: 'admin' }).success).toBe(false)
		expect(signUpSchema.safeParse({ ...valid, username: 'no spaces' }).success).toBe(false)
		expect(signUpSchema.safeParse({ ...valid, username: 'ab' }).success).toBe(false)
	})

	it('needs a real email', () => {
		expect(signInSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false)
	})
})

describe('after sign-in', () => {
	it('only returns to paths on this site', () => {
		expect(safeNextPath('/nights/abc')).toBe('/nights/abc')
		expect(safeNextPath('https://evil.example')).toBe('/nights')
		expect(safeNextPath('//evil.example')).toBe('/nights')
		expect(safeNextPath('/sign-in')).toBe('/nights')
		expect(safeNextPath(null)).toBe('/nights')
	})
})
