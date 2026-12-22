import { z } from 'zod'
import { formatClock } from '@/features/movie-night/playback'

export const QUESTION_MAX = 500
export const ANSWER_MAX = 2000
export const HISTORY_MAX = 6
export const POSITION_MAX = 86400

export interface FilmContext {
	tmdbId: number
	title: string
	year: number | null
	runtimeMinutes: number | null
	tagline: string
	overview: string
	genres: string[]
	directors: string[]
	cast: { name: string; character: string }[]
}

const position = z.number().finite().min(0).max(POSITION_MAX)

export const askSchema = z.object({
	tmdbId: z.number().int().positive().nullable(),
	sourceTitle: z.string().trim().max(200),
	position,
	question: z.string().trim().min(1).max(QUESTION_MAX),
	history: z
		.array(
			z.object({
				question: z.string().trim().min(1).max(QUESTION_MAX),
				answer: z.string().max(ANSWER_MAX),
				position,
			}),
		)
		.max(HISTORY_MAX),
})

export type AskRequest = z.infer<typeof askSchema>
export type HistoryTurn = AskRequest['history'][number]

export interface ChatMessage {
	role: 'system' | 'user' | 'assistant'
	content: string
}

export const clockOf = (seconds: number) => formatClock(seconds)

export const runtimeClock = (minutes: number | null) => (minutes ? formatClock(minutes * 60) : null)

const describeFilm = (film: FilmContext) => {
	const lines = [`Title: ${film.title}${film.year ? ` (${film.year})` : ''}`]
	if (film.runtimeMinutes) lines.push(`Runtime: ${runtimeClock(film.runtimeMinutes)}`)
	if (film.genres.length) lines.push(`Genres: ${film.genres.join(', ')}`)
	if (film.directors.length) lines.push(`Directed by: ${film.directors.join(', ')}`)
	if (film.tagline) lines.push(`Tagline: ${film.tagline}`)
	if (film.overview) lines.push(`Synopsis: ${film.overview}`)
	if (film.cast.length)
		lines.push(`Main cast: ${film.cast.map(c => (c.character ? `${c.name} as ${c.character}` : c.name)).join('; ')}`)
	return lines.join('\n')
}

export const systemPrompt = (film: FilmContext | null, sourceTitle: string, at: number) => {
	const now = clockOf(at)
	const of = film?.runtimeMinutes ? ` of about ${runtimeClock(film.runtimeMinutes)}` : ''
	const common = `You are the film assistant in Houselights, a watch-party app. A viewer is asking about what they are watching right now, at ${now}${of} into the video.

You cannot see or hear the video. You don't know what is on screen, who is in the current shot or what was just said. Never claim or imply that you can.`

	if (!film)
		return `${common}

You have no film details: the video${sourceTitle ? ` ("${sourceTitle}")` : ''} isn't linked to a film you can identify, so all you know is the playback position. Say this plainly. Don't guess which film it is or what happens in it. You can still answer general questions that don't depend on the film.

Answer in 1 to 3 short sentences of plain text.`

	return `${common}

What you have:
- The film details below, from TMDB.
- The playback position: ${now}${of}.
- Your own general knowledge of the film, which may be incomplete or wrong.

${describeFilm(film)}

Rules:
1. No spoilers. Only talk about what happens before ${now}. If an answer would need anything later, say you'll keep that for later.
2. Your sense of when scenes happen is approximate. If you're not sure whether something has happened by ${now}, stay vague or say you're not sure rather than risk a spoiler.
3. If a question depends on what's on screen, such as "who is this guy?", say you can't see the screen, then help another way: name the main characters likely introduced by now with their actors, or ask the viewer to describe the person or scene.
4. If you don't know this film well, or you're unsure, say so plainly. Never invent characters, events or details.
5. Answer in 2 to 5 short sentences of plain text, with no headings or lists. Put the actor in brackets after a character's name when it helps.`
}

export const buildMessages = (film: FilmContext | null, ask: AskRequest): ChatMessage[] => [
	{ role: 'system', content: systemPrompt(film, ask.sourceTitle, ask.position) },
	...ask.history.flatMap((turn): ChatMessage[] => [
		{ role: 'user', content: `[At ${clockOf(turn.position)}] ${turn.question}` },
		{ role: 'assistant', content: turn.answer },
	]),
	{ role: 'user', content: `[At ${clockOf(ask.position)}] ${ask.question}` },
]

export const createSseReader = () => {
	let buffer = ''
	let done = false
	return {
		get done() {
			return done
		},
		push(chunk: string): string {
			buffer += chunk
			const lines = buffer.split(/\r?\n/)
			buffer = lines.pop() ?? ''
			let text = ''
			for (const raw of lines) {
				const line = raw.trim()
				if (!line.startsWith('data:')) continue
				const data = line.slice(5).trim()
				if (data === '[DONE]') {
					done = true
					continue
				}
				try {
					const parsed = JSON.parse(data) as { choices?: { delta?: { content?: unknown } }[] }
					const piece = parsed.choices?.[0]?.delta?.content
					if (typeof piece === 'string') text += piece
				} catch {}
			}
			return text
		},
	}
}

export const SHARED_WINDOW_SECONDS = 120

export const normaliseQuestion = (question: string) =>
	question
		.toLowerCase()
		.replace(/[’']/g, "'")
		.replace(/[^\p{L}\p{N}' ]+/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim()

export const cacheKeyFor = (tmdbId: number | null, position: number, question: string) =>
	`${tmdbId ?? 'none'}:${Math.floor(position / SHARED_WINDOW_SECONDS)}:${normaliseQuestion(question)}`

export const ASSISTANT_PROBLEMS = [
	'not-configured',
	'signed-out',
	'invalid',
	'rate-limited',
	'daily-limit',
	'busy',
	'quota',
	'misconfigured',
	'unreachable',
	'unavailable',
] as const

export type AssistantProblem = (typeof ASSISTANT_PROBLEMS)[number]

export const problemFromResponse = (status: number, error: unknown): AssistantProblem => {
	if (error === 'sign-in-required' || status === 401) return 'signed-out'
	if (typeof error === 'string' && (ASSISTANT_PROBLEMS as readonly string[]).includes(error))
		return error as AssistantProblem
	return 'unavailable'
}

export const waitText = (seconds: number) => {
	if (seconds < 90) return 'a minute'
	const minutes = Math.round(seconds / 60)
	if (minutes < 90) return `${minutes} minutes`
	return `${Math.round(minutes / 60)} hours`
}

export const problemText = (problem: AssistantProblem, retryAfter: number | null = null) => {
	switch (problem) {
		case 'not-configured':
			return 'The assistant isn’t set up on this site yet.'
		case 'signed-out':
			return 'Sign in again to ask the assistant.'
		case 'invalid':
			return 'That question couldn’t be sent. Try a shorter one.'
		case 'rate-limited':
			return 'You’re asking quickly. Try again in a minute.'
		case 'daily-limit':
			return 'You’ve asked 40 questions today, the daily limit. It resets within a day.'
		case 'busy':
			return 'Lots of people are asking right now. Try again in a minute.'
		case 'quota':
			return retryAfter
				? `The free AI models are at their limit. Try again in about ${waitText(retryAfter)}.`
				: 'The free AI limit for today is used up. Try again tomorrow.'
		case 'misconfigured':
			return 'The AI service turned the request down. Its key or model name may be wrong.'
		case 'unreachable':
			return 'Couldn’t reach the AI service. Try again.'
		case 'unavailable':
			return 'The assistant couldn’t answer just now. Try again.'
	}
}

export interface FilmChoice {
	tmdbId: number | null
	label: string | null
	from: 'source' | 'pick' | null
}

export const filmFor = (
	source: { kind: string; id: string; title: string } | null,
	picked: { tmdbId: string; title: string; year: number | null } | null,
	usePick: boolean,
): FilmChoice => {
	if (source?.kind === 'external' && /^[0-9]{1,9}$/.test(source.id))
		return { tmdbId: Number(source.id), label: source.title, from: 'source' }
	if (usePick && picked && /^[0-9]{1,9}$/.test(picked.tmdbId))
		return {
			tmdbId: Number(picked.tmdbId),
			label: picked.year ? `${picked.title} (${picked.year})` : picked.title,
			from: 'pick',
		}
	return { tmdbId: null, label: null, from: null }
}
