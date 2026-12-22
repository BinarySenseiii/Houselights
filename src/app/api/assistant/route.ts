import { type NextRequest } from 'next/server'
import {
	askSchema,
	buildMessages,
	cacheKeyFor,
	type FilmContext,
	SHARED_WINDOW_SECONDS,
} from '@/features/assistant/assistant'
import { createAnswerCache, keepingText } from '@/server/answer-cache'
import { AssistantError, assistantRoutes, createFallback, filmContextOf } from '@/server/assistant'
import { bearerToken, verifyIdToken } from '@/server/firebase-auth'
import { createRateLimiter } from '@/server/rate-limit'
import { getMovie, isTmdbConfigured } from '@/server/tmdb'

export const maxDuration = 60

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const personPerMinute = createRateLimiter({ limit: 4, windowMs: MINUTE })
const personPerDay = createRateLimiter({ limit: 40, windowMs: DAY })
const sitePerMinute = createRateLimiter({ limit: 20, windowMs: MINUTE })
const sitePerDay = createRateLimiter({ limit: 240, windowMs: DAY })
const answers = createAnswerCache({ max: 300, ttlMs: 6 * 60 * MINUTE })
const fallback = createFallback()

const fail = (error: string, status: number, retryAfter?: number | null) =>
	Response.json(
		{ error, ...(retryAfter ? { retryAfter } : {}) },
		{ status, headers: { ...NO_STORE, ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}) } },
	)

export async function GET() {
	const routes = assistantRoutes()
	return Response.json({ configured: routes.length > 0, models: routes.map(r => r.label) }, { headers: NO_STORE })
}

const loadFilm = async (tmdbId: number | null): Promise<FilmContext | null> => {
	if (!tmdbId || !isTmdbConfigured()) return null
	try {
		const movie = await getMovie(tmdbId)
		return movie ? filmContextOf(movie) : null
	} catch {
		return null
	}
}

const textResponse = (body: ReadableStream<Uint8Array> | string, film: FilmContext | null, extra = {}) =>
	new Response(body, {
		headers: {
			...NO_STORE,
			'Content-Type': 'text/plain; charset=utf-8',
			'X-Assistant-Film': film ? 'known' : 'unknown',
			...extra,
		},
	})

export async function POST(request: NextRequest) {
	const routes = assistantRoutes()
	if (!routes.length) return fail('not-configured', 501)

	const token = bearerToken(request.headers.get('authorization') ?? undefined)
	const uid = token ? await verifyIdToken(token) : null
	if (!uid) return fail('sign-in-required', 401)

	let body: unknown
	try {
		body = await request.json()
	} catch {
		return fail('invalid', 400)
	}
	const parsed = askSchema.safeParse(body)
	if (!parsed.success) return fail('invalid', 400)

	if (!personPerMinute(uid)) return fail('rate-limited', 429, 60)
	if (!personPerDay(uid)) return fail('daily-limit', 429)

	const film = await loadFilm(parsed.data.tmdbId)
	const shared = parsed.data.history.length === 0
	const ask = shared
		? {
				...parsed.data,
				position: Math.floor(parsed.data.position / SHARED_WINDOW_SECONDS) * SHARED_WINDOW_SECONDS,
			}
		: parsed.data
	const key = shared ? cacheKeyFor(film?.tmdbId ?? null, ask.position, ask.question) : null

	const cached = key ? answers.get(key) : null
	if (cached) return textResponse(cached, film, { 'X-Assistant-Shared': '1' })

	if (!sitePerMinute('site')) return fail('busy', 429, 60)
	if (!sitePerDay('site')) return fail('quota', 429)

	try {
		const { stream, route } = await fallback(
			routes,
			buildMessages(film, ask),
			AbortSignal.any([request.signal, AbortSignal.timeout(55_000)]),
		)
		const body = key ? keepingText(stream, text => answers.set(key, text)) : stream
		return textResponse(body, film, { 'X-Assistant-Model': route.label })
	} catch (err) {
		if (!(err instanceof AssistantError)) {
			console.error(err)
			return fail('unavailable', 503)
		}
		if (err.status === 429) return fail('quota', 429, err.retryAfter)
		if (err.status === 502) return fail('misconfigured', 502)
		if (err.status === 504) return fail('unreachable', 504)
		return fail('unavailable', err.status)
	}
}
