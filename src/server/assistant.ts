import 'server-only'
import { type ChatMessage, createSseReader, type FilmContext } from '@/features/assistant/assistant'
import { type MovieDetails } from '@/features/movies/movie'
import { serverEnv } from './env'

export const GROQ_BASE_URL = 'https://api.groq.com/openai/v1'
export const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']
export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
export const OPENROUTER_MODEL = 'openrouter/free'

export interface ModelRoute {
	key: string
	label: string
	baseUrl: string
	apiKey: string | null
	model: string
	extra: Record<string, unknown>
	maxTokens: number
}

const isReasoningModel = (model: string) => model.startsWith('openai/gpt-oss')

const splitModels = (value: string | undefined, fallback: string[]) => {
	const list = (value ?? '')
		.split(',')
		.map(m => m.trim())
		.filter(Boolean)
	return list.length ? list : fallback
}

const shortName = (model: string) => model.split('/').pop() ?? model

export const assistantRoutes = (env = serverEnv): ModelRoute[] => {
	const routes: ModelRoute[] = []
	if (env.GROQ_API_KEY)
		for (const model of splitModels(env.GROQ_MODELS, GROQ_MODELS))
			routes.push({
				key: `groq:${model}`,
				label: `${shortName(model)} on Groq`,
				baseUrl: GROQ_BASE_URL,
				apiKey: env.GROQ_API_KEY,
				model,
				extra: isReasoningModel(model) ? { reasoning_effort: 'low' } : {},
				maxTokens: isReasoningModel(model) ? 1200 : 500,
			})
	if (env.OPENROUTER_API_KEY) {
		const model = env.OPENROUTER_MODEL ?? OPENROUTER_MODEL
		routes.push({
			key: `openrouter:${model}`,
			label: model === OPENROUTER_MODEL ? 'free models on OpenRouter' : `${shortName(model)} on OpenRouter`,
			baseUrl: OPENROUTER_BASE_URL,
			apiKey: env.OPENROUTER_API_KEY,
			model,
			extra: {},
			maxTokens: 1200,
		})
	}
	if (env.AI_BASE_URL && env.AI_MODEL)
		routes.push({
			key: `custom:${env.AI_MODEL}`,
			label: shortName(env.AI_MODEL),
			baseUrl: env.AI_BASE_URL.replace(/\/+$/, ''),
			apiKey: env.AI_API_KEY ?? null,
			model: env.AI_MODEL,
			extra: {},
			maxTokens: 700,
		})
	return routes
}

export class AssistantError extends Error {
	constructor(
		public status: number,
		message: string,
		public retryAfter: number | null = null,
	) {
		super(message)
	}
}

export const filmContextOf = (movie: MovieDetails): FilmContext => ({
	tmdbId: movie.id,
	title: movie.title,
	year: movie.year,
	runtimeMinutes: movie.runtime,
	tagline: movie.tagline,
	overview: movie.overview,
	genres: movie.genres.map(g => g.name),
	directors: movie.directors,
	cast: movie.cast.slice(0, 10).map(c => ({ name: c.name, character: c.character })),
})

const CONTROL_TOKEN = /<\|[a-z_]+\|>/g

const retryAfterOf = (res: Response) => {
	const value = Number(res.headers.get('retry-after'))
	return Number.isFinite(value) && value > 0 ? Math.min(value, 24 * 60 * 60) : null
}

export async function streamAnswer(
	route: Pick<ModelRoute, 'baseUrl' | 'apiKey' | 'model' | 'extra' | 'maxTokens'>,
	messages: ChatMessage[],
	signal: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
	let res: Response
	try {
		res = await fetch(`${route.baseUrl}/chat/completions`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				...(route.apiKey ? { authorization: `Bearer ${route.apiKey}` } : {}),
			},
			body: JSON.stringify({
				model: route.model,
				messages,
				stream: true,
				temperature: 0.3,
				max_tokens: route.maxTokens,
				...route.extra,
			}),
			signal,
		})
	} catch {
		throw new AssistantError(504, 'The AI model could not be reached.')
	}
	if (!res.ok || !res.body) {
		await res.body?.cancel().catch(() => {})
		if (res.status === 429) throw new AssistantError(429, 'The AI model is rate limited.', retryAfterOf(res))
		if ([400, 401, 403, 404].includes(res.status))
			throw new AssistantError(502, `The AI model rejected the request (${res.status}).`)
		throw new AssistantError(503, `The AI model failed (${res.status}).`)
	}

	const reader = res.body.getReader()
	const decoder = new TextDecoder()
	const encoder = new TextEncoder()
	const sse = createSseReader()
	const emit = (controller: ReadableStreamDefaultController<Uint8Array>, text: string) => {
		const clean = text.replace(CONTROL_TOKEN, '')
		if (clean) controller.enqueue(encoder.encode(clean))
		return clean.length > 0
	}
	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				for (;;) {
					const { value, done } = await reader.read()
					if (done) {
						emit(controller, sse.push(decoder.decode() + '\n'))
						controller.close()
						return
					}
					const sent = emit(controller, sse.push(decoder.decode(value, { stream: true })))
					if (sse.done) {
						await reader.cancel().catch(() => {})
						controller.close()
						return
					}
					if (sent) return
				}
			} catch (err) {
				controller.error(err)
			}
		},
		cancel() {
			return reader.cancel().catch(() => {})
		},
	})
}

export const createFallback = (cooldownMs = 60_000) => {
	const coolingUntil = new Map<string, number>()

	return async (
		routes: ModelRoute[],
		messages: ChatMessage[],
		signal: AbortSignal,
		now = Date.now(),
	): Promise<{ stream: ReadableStream<Uint8Array>; route: ModelRoute }> => {
		let lastError: AssistantError | null = null
		let soonestRetry: number | null = null
		const noteRetry = (seconds: number) => {
			soonestRetry = soonestRetry === null ? seconds : Math.min(soonestRetry, seconds)
		}

		for (const route of routes) {
			const until = coolingUntil.get(route.key) ?? 0
			if (until > now) {
				noteRetry(Math.ceil((until - now) / 1000))
				continue
			}
			try {
				return { stream: await streamAnswer(route, messages, signal), route }
			} catch (err) {
				if (signal.aborted) throw err
				const error = err instanceof AssistantError ? err : new AssistantError(503, String(err))
				if (error.status === 429) {
					const wait = error.retryAfter ? error.retryAfter * 1000 : cooldownMs
					coolingUntil.set(route.key, now + wait)
					noteRetry(Math.ceil(wait / 1000))
				}
				lastError = error
			}
		}

		if (soonestRetry !== null) throw new AssistantError(429, 'Every free model is busy.', soonestRetry)
		throw lastError ?? new AssistantError(501, 'No AI model is set up.')
	}
}
