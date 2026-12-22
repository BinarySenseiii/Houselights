import { describe, expect, it } from 'vitest'
import { createAnswerCache, keepingText } from './answer-cache'

describe('createAnswerCache', () => {
	it('returns answers until they expire and drops the oldest when full', () => {
		const cache = createAnswerCache({ max: 2, ttlMs: 1000 })
		cache.set('a', 'A', 0)
		cache.set('b', 'B', 0)
		expect(cache.get('a', 500)).toBe('A')
		cache.set('c', 'C', 500)
		expect(cache.get('b', 600)).toBeNull()
		expect(cache.get('a', 600)).toBe('A')
		expect(cache.get('a', 1001)).toBeNull()
	})
})

describe('keepingText', () => {
	it('passes the stream through and hands over the full text at the end', async () => {
		const encoder = new TextEncoder()
		const source = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(encoder.encode('Cooper is '))
				controller.enqueue(encoder.encode('a pilot.'))
				controller.close()
			},
		})
		let kept = ''
		const text = await new Response(keepingText(source, t => (kept = t))).text()
		expect(text).toBe('Cooper is a pilot.')
		expect(kept).toBe('Cooper is a pilot.')
	})
})
