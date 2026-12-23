import { type NextRequest } from 'next/server'
import { adminDb } from '@/server/firebase-admin'
import { bearerToken, verifyIdToken } from '@/server/firebase-auth'
import { adminHostStore, handleHost } from '@/server/host-election'
import { createRateLimiter } from '@/server/rate-limit'

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const perPerson = createRateLimiter({ limit: 30, windowMs: 10_000 })

const reply = (body: object, status = 200) => Response.json(body, { status, headers: NO_STORE })

export async function POST(request: NextRequest) {
	const db = adminDb()
	if (!db) return reply({ error: 'not-configured', now: Date.now() }, 501)

	const token = bearerToken(request.headers.get('authorization') ?? undefined)
	const uid = token ? await verifyIdToken(token) : null
	if (!uid) return reply({ error: 'sign-in-required', now: Date.now() }, 401)
	if (!perPerson(uid, Date.now())) return reply({ error: 'slow-down', now: Date.now() }, 429)

	let body: unknown
	try {
		body = await request.json()
	} catch {
		return reply({ error: 'invalid', now: Date.now() }, 400)
	}

	try {
		const result = await handleHost(uid, body, { store: adminHostStore(db), now: Date.now })
		return reply(result.body, result.status)
	} catch (err) {
		console.error('Host election step failed', err)
		return reply({ error: 'unavailable', now: Date.now() }, 503)
	}
}
