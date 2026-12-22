import { describe, expect, it } from 'vitest'
import { initialsOf, validateUsername } from './profile'

describe('validateUsername', () => {
	it('accepts lowercase letters, numbers and underscores', () => {
		expect(validateUsername('faisal_watches')).toBeNull()
		expect(validateUsername('  Faisal ')).toBeNull()
	})
	it('rejects short, long, symbolic and reserved names', () => {
		expect(validateUsername('ab')).toMatch(/at least 3/)
		expect(validateUsername('a'.repeat(21))).toMatch(/20 characters/)
		expect(validateUsername('faisal.t')).toMatch(/lowercase letters/)
		expect(validateUsername('settings')).toMatch(/reserved/)
	})
})

describe('initialsOf', () => {
	it('uses up to two initials', () => {
		expect(initialsOf('faisal tariq khan')).toBe('FT')
		expect(initialsOf('')).toBe('?')
	})
})
