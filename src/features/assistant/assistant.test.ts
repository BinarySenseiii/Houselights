import { describe, expect, it } from 'vitest'
import {
	askSchema,
	buildMessages,
	createSseReader,
	type FilmContext,
	filmFor,
	cacheKeyFor,
	problemFromResponse,
	problemText,
	systemPrompt,
} from './assistant'

const film: FilmContext = {
	tmdbId: 157336,
	title: 'Interstellar',
	year: 2014,
	runtimeMinutes: 169,
	tagline: 'Mankind was born on Earth. It was never meant to die here.',
	overview: 'A team of explorers travel through a wormhole in space.',
	genres: ['Adventure', 'Drama', 'Science Fiction'],
	directors: ['Christopher Nolan'],
	cast: [
		{ name: 'Matthew McConaughey', character: 'Cooper' },
		{ name: 'Anne Hathaway', character: 'Brand' },
	],
}

const ask = (overrides: Partial<Parameters<typeof buildMessages>[1]> = {}) =>
	askSchema.parse({
		tmdbId: 157336,
		sourceTitle: 'Interstellar',
		position: 2530,
		question: 'Who is Brand?',
		history: [],
		...overrides,
	})

describe('systemPrompt', () => {
	it('gives the film details, the position and the runtime', () => {
		const prompt = systemPrompt(film, 'Interstellar', 2530)
		expect(prompt).toContain('Title: Interstellar (2014)')
		expect(prompt).toContain('Matthew McConaughey as Cooper')
		expect(prompt).toContain('Directed by: Christopher Nolan')
		expect(prompt).toContain('42:10 of about 2:49:00')
	})

	it('says it cannot see the video and forbids spoilers past the position', () => {
		const prompt = systemPrompt(film, 'Interstellar', 2530)
		expect(prompt).toMatch(/cannot see or hear the video/)
		expect(prompt).toMatch(/Only talk about what happens before 42:10/)
		expect(prompt).toMatch(/say so plainly/)
	})

	it('holds back at the very start and keeps later characters out', () => {
		expect(systemPrompt(film, 'Interstellar', 10)).toMatch(/has only just started \(0:10\)/)
		expect(systemPrompt(film, 'Interstellar', 2530)).not.toMatch(/only just started/)
		expect(systemPrompt(film, 'Interstellar', 2530)).toMatch(/Don't mention characters who are only introduced later/)
	})

	it('admits it knows nothing about the film when none is linked', () => {
		const prompt = systemPrompt(null, 'Cat compilation', 65)
		expect(prompt).toContain('no film details')
		expect(prompt).toContain('"Cat compilation"')
		expect(prompt).not.toContain('Title:')
	})
})

describe('buildMessages', () => {
	it('tags each question with the time it was asked and keeps the history in order', () => {
		const messages = buildMessages(
			film,
			ask({ history: [{ question: 'What is this place?', answer: 'A farm.', position: 300 }] }),
		)
		expect(messages.map(m => m.role)).toEqual(['system', 'user', 'assistant', 'user'])
		expect(messages[1].content).toBe('[At 5:00] What is this place?')
		expect(messages[3].content).toMatch(
			/^\[At 42:10\] Who is Brand\?\n\n\(Answer only with what the film has shown or explained before 42:10\./,
		)
	})
})

describe('askSchema', () => {
	it('rejects empty or very long questions, bad positions and long histories', () => {
		expect(askSchema.safeParse({ ...ask(), question: '   ' }).success).toBe(false)
		expect(askSchema.safeParse({ ...ask(), question: 'x'.repeat(501) }).success).toBe(false)
		expect(askSchema.safeParse({ ...ask(), position: -1 }).success).toBe(false)
		expect(askSchema.safeParse({ ...ask(), tmdbId: 1.5 }).success).toBe(false)
		const turn = { question: 'q', answer: 'a', position: 1 }
		expect(askSchema.safeParse({ ...ask(), history: Array(7).fill(turn) }).success).toBe(false)
	})
})

describe('createSseReader', () => {
	it('joins content deltas across chunk boundaries and stops at [DONE]', () => {
		const sse = createSseReader()
		const delta = (s: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: s } }] })}\n\n`
		const stream = delta('Cooper is ') + delta('a former pilot.') + 'data: [DONE]\n\n'
		const out = [stream.slice(0, 17), stream.slice(17, 60), stream.slice(60)].map(c => sse.push(c)).join('')
		expect(out).toBe('Cooper is a former pilot.')
		expect(sse.done).toBe(true)
	})

	it('ignores comments, role-only deltas and broken lines', () => {
		const sse = createSseReader()
		const out = sse.push(': ping\n\ndata: {"choices":[{"delta":{"role":"assistant"}}]}\n\ndata: {oops\n\n')
		expect(out).toBe('')
		expect(sse.done).toBe(false)
	})
})

describe('problemFromResponse', () => {
	it('maps the route’s errors to problems the panel can explain', () => {
		expect(problemFromResponse(429, 'quota')).toBe('quota')
		expect(problemFromResponse(429, 'daily-limit')).toBe('daily-limit')
		expect(problemFromResponse(401, undefined)).toBe('signed-out')
		expect(problemFromResponse(500, 'something odd')).toBe('unavailable')
	})

	it('says how long to wait when the free models are at their limit', () => {
		expect(problemText('quota', 30)).toMatch(/about a minute/)
		expect(problemText('quota', 900)).toMatch(/about 15 minutes/)
		expect(problemText('quota', null)).toMatch(/tomorrow/)
	})
})

describe('cacheKeyFor', () => {
	it('treats the same question in the same two-minute window as one, whatever the punctuation', () => {
		expect(cacheKeyFor(1, 2530, 'Recap what’s happened so far?')).toBe(
			cacheKeyFor(1, 2525, "recap what's  happened so far"),
		)
		expect(cacheKeyFor(1, 2530, 'Recap')).not.toBe(cacheKeyFor(1, 2640, 'Recap'))
		expect(cacheKeyFor(1, 2530, 'Recap')).not.toBe(cacheKeyFor(2, 2530, 'Recap'))
	})
})

describe('filmFor', () => {
	const picked = { tmdbId: '157336', title: 'Interstellar', year: 2014 }

	it('uses the streaming film when the room is watching one', () => {
		expect(filmFor({ kind: 'external', id: '603', title: 'The Matrix' }, picked, true)).toEqual({
			tmdbId: 603,
			label: 'The Matrix',
			from: 'source',
		})
	})

	it('falls back to tonight’s pick for links and YouTube, unless turned off', () => {
		const link = { kind: 'url', id: 'abc123', title: 'movie.mp4' }
		expect(filmFor(link, picked, true)).toEqual({ tmdbId: 157336, label: 'Interstellar (2014)', from: 'pick' })
		expect(filmFor(link, picked, false)).toEqual({ tmdbId: null, label: null, from: null })
		expect(filmFor(link, null, true)).toEqual({ tmdbId: null, label: null, from: null })
	})
})
