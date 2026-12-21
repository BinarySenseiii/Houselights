import { describe, expect, it } from 'vitest'
import { tmdbReviewText } from './tmdbText'

describe('tmdbReviewText', () => {
	it('drops tags and markdown emphasis, keeps words and line breaks', () => {
		expect(tmdbReviewText('So glad to tick <em>Interstellar</em> off.<br/>**Great** film &amp; _score_.')).toBe(
			'So glad to tick Interstellar off.\nGreat film & score.',
		)
	})
	it('leaves snake_case and lone asterisks alone', () => {
		expect(tmdbReviewText('rated 5* by some_user')).toBe('rated 5* by some_user')
	})
})
