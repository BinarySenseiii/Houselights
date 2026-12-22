import { createServer, type Server } from 'node:http'
import { type AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { AssistantError, assistantRoutes, createFallback, streamAnswer } = await import('./assistant')
type Route = ReturnType<typeof assistantRoutes>[number]

let server: Server
let base = ''
const seen: { path?: string; auth?: string; body?: Record<string, unknown> }[] = []

const delta = (s: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: s } }] })}\n\n`

beforeAll(async () => {
	server = createServer((req, res) => {
		let raw = ''
		req.on('data', c => (raw += c))
		req.on('end', () => {
			seen.push({ path: req.url, auth: req.headers.authorization, body: JSON.parse(raw || '{}') })
			if (req.url?.startsWith('/missing')) return void res.writeHead(404).end('{"error":"model not found"}')
			if (req.url?.startsWith('/limited'))
				return void res.writeHead(429, { 'retry-after': '30' }).end('{"error":"rate limited"}')
			res.writeHead(200, { 'content-type': 'text/event-stream' })
			if (req.url?.startsWith('/thinking')) {
				const thinking = `data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant', content: '' } }] })}\n\n`
				const steps = [thinking, thinking, thinking, delta('Done thinking.'), 'data: [DONE]\n\n']
				let j = 0
				const slow = setInterval(() => {
					res.write(steps[j++])
					if (j === steps.length) {
						clearInterval(slow)
						res.end()
					}
				}, 40)
				return
			}
			const parts = [
				`data: ${JSON.stringify({ choices: [{ delta: { reasoning: 'thinking…' } }] })}\n\n`,
				delta('I can’t see the screen, '),
				delta('but Cooper (Matthew McConaughey) '),
				delta('is a pilot.<|return|>'),
			]
			let i = 0
			const tick = setInterval(() => {
				if (i < parts.length) res.write(parts[i++])
				else {
					res.end('data: [DONE]\n\n')
					clearInterval(tick)
				}
			}, 5)
		})
	})
	await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(() => new Promise<void>(resolve => server.close(() => resolve())))

const route = (path: string, overrides: Partial<Route> = {}): Route => ({
	key: path,
	label: path,
	baseUrl: `${base}${path}`,
	apiKey: null,
	model: 'test-model',
	extra: {},
	maxTokens: 500,
	...overrides,
})

const readAll = (stream: ReadableStream<Uint8Array>) => new Response(stream).text()
const ask = [{ role: 'user' as const, content: 'Who is Cooper?' }]
const answer = 'I can’t see the screen, but Cooper (Matthew McConaughey) is a pilot.'

describe('assistantRoutes', () => {
	it('is empty until a key or endpoint is set', () => {
		expect(assistantRoutes({})).toEqual([])
	})

	it('tries both free gpt-oss models on Groq first, then OpenRouter’s free router, then a custom endpoint', () => {
		const routes = assistantRoutes({
			GROQ_API_KEY: 'g',
			OPENROUTER_API_KEY: 'o',
			AI_BASE_URL: 'http://localhost:11434/v1/',
			AI_MODEL: 'llama3.2:3b',
		})
		expect(routes.map(r => r.key)).toEqual([
			'groq:openai/gpt-oss-120b',
			'groq:openai/gpt-oss-20b',
			'openrouter:openrouter/free',
			'custom:llama3.2:3b',
		])
		expect(routes[0]).toMatchObject({ label: 'gpt-oss-120b on Groq', extra: { reasoning_effort: 'low' } })
		expect(routes[3].baseUrl).toBe('http://localhost:11434/v1')
	})

	it('lets you choose the Groq models', () => {
		expect(assistantRoutes({ GROQ_API_KEY: 'g', GROQ_MODELS: 'qwen/qwen3-32b' }).map(r => r.model)).toEqual([
			'qwen/qwen3-32b',
		])
	})
})

describe('streamAnswer', () => {
	it('streams only the answer text, without reasoning or control tokens, and sends the key and extras', async () => {
		const stream = await streamAnswer(
			route('/ok', { apiKey: 'free-key', extra: { reasoning_effort: 'low' } }),
			ask,
			AbortSignal.timeout(5000),
		)
		expect(await readAll(stream)).toBe(answer)
		const request = seen.at(-1)!
		expect(request.auth).toBe('Bearer free-key')
		expect(request.body).toMatchObject({ model: 'test-model', stream: true, reasoning_effort: 'low' })
	})

	it('keeps reading through chunks that carry no answer text', async () => {
		const stream = await streamAnswer(route('/thinking'), ask, AbortSignal.timeout(5000))
		expect(await readAll(stream)).toBe('Done thinking.')
	})

	it('sends no authorization header without a key', async () => {
		await readAll(await streamAnswer(route('/ok'), ask, AbortSignal.timeout(5000)))
		expect(seen.at(-1)!.auth).toBeUndefined()
	})

	it('reports an unknown model as misconfigured and a dead endpoint as unreachable', async () => {
		await expect(streamAnswer(route('/missing'), ask, AbortSignal.timeout(5000))).rejects.toMatchObject({
			status: 502,
		})
		const err = await streamAnswer(
			{ ...route('/ok'), baseUrl: 'http://127.0.0.1:9' },
			ask,
			AbortSignal.timeout(5000),
		).catch(e => e)
		expect(err).toBeInstanceOf(AssistantError)
		expect(err.status).toBe(504)
	})

	it('passes on the provider’s retry-after when it is rate limited', async () => {
		await expect(streamAnswer(route('/limited'), ask, AbortSignal.timeout(5000))).rejects.toMatchObject({
			status: 429,
			retryAfter: 30,
		})
	})
})

describe('createFallback', () => {
	it('moves to the next model when one is rate limited, and skips it while it cools down', async () => {
		const fallback = createFallback()
		const routes = [route('/limited'), route('/ok')]

		const first = await fallback(routes, ask, AbortSignal.timeout(5000), 0)
		expect(first.route.key).toBe('/ok')
		expect(await readAll(first.stream)).toBe(answer)

		const before = seen.length
		const second = await fallback(routes, ask, AbortSignal.timeout(5000), 10_000)
		await readAll(second.stream)
		expect(seen.slice(before).map(r => r.path)).toEqual(['/ok/chat/completions'])

		const after = seen.length
		await readAll((await fallback(routes, ask, AbortSignal.timeout(5000), 31_000)).stream)
		expect(seen.slice(after).map(r => r.path)).toEqual(['/limited/chat/completions', '/ok/chat/completions'])
	})

	it('says when to try again once every model is at its limit', async () => {
		const fallback = createFallback()
		await expect(
			fallback([route('/limited'), route('/limited', { key: 'second' })], ask, AbortSignal.timeout(5000), 0),
		).rejects.toMatchObject({ status: 429, retryAfter: 30 })
	})

	it('falls through a broken model to a working one', async () => {
		const fallback = createFallback()
		const { route: used } = await fallback([route('/missing'), route('/ok')], ask, AbortSignal.timeout(5000), 0)
		expect(used.key).toBe('/ok')
	})
})
