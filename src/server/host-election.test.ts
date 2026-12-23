import { describe, expect, it, vi } from 'vitest'
import { OFFLINE_AFTER_MS, VOTE_MS, type HostElection, type SessionView } from '@/features/movie-night/host-election'

vi.mock('server-only', () => ({}))

const { handleHost } = await import('./host-election')
type Store = Parameters<typeof handleHost>[2]['store']

const T0 = 2_000_000_000

const memory = () => {
	const state = {
		hostUid: 'host',
		hostName: 'Hosty',
		members: ['host', 'ana', 'ben'],
		seenAt: { host: T0 - 60_000, ana: T0, ben: T0 } as Record<string, number>,
		live: true,
		election: null as HostElection | null,
		transfers: 0,
	}
	let queue = Promise.resolve()
	const store: Store = {
		transact: (_night, now, decide) => {
			const run = queue.then(() => {
				const view: SessionView = {
					hostUid: state.hostUid,
					hostName: state.hostName,
					members: state.members,
					presence: Object.fromEntries(
						Object.entries(state.seenAt).map(([uid, at]) => [uid, { at, name: uid.toUpperCase(), photo: '' }]),
					),
					live: state.live,
					election: state.election ? structuredClone(state.election) : null,
					now,
				}
				const { plan, reply } = decide(view)
				if (plan?.election) state.election = plan.election
				if (plan?.newHost) {
					state.hostUid = plan.newHost.uid
					state.hostName = plan.newHost.name
					state.transfers++
				}
				return reply
			})
			queue = run.then(
				() => undefined,
				() => undefined,
			)
			return run
		},
	}
	return { state, store }
}

const call = (m: ReturnType<typeof memory>, uid: string, action: object, now = T0) =>
	handleHost(uid, { nightId: 'night1', action }, { store: m.store, now: () => now })

describe('the host election server', () => {
	it('refuses outsiders and malformed requests', async () => {
		const m = memory()
		expect((await call(m, 'eve', { type: 'check' })).status).toBe(403)
		expect(
			(await handleHost('ana', { nightId: '../x', action: { type: 'check' } }, { store: m.store, now: () => T0 }))
				.status,
		).toBe(400)
		expect((await call(m, 'ana', { type: 'vote', candidate: 'a/b' })).status).toBe(400)
		expect(m.state.election).toBeNull()
	})

	it('opens one election however many people notice the host is gone at once', async () => {
		const m = memory()
		const replies = await Promise.all([call(m, 'ana', { type: 'check' }), call(m, 'ben', { type: 'check' })])
		expect(replies.map(r => r.status)).toEqual([200, 200])
		expect(m.state.election).toMatchObject({ round: 1, status: 'open', candidates: ['ana', 'ben'] })
		expect(m.state.transfers).toBe(0)
	})

	it('hands over host as soon as everyone has voted, and only once', async () => {
		const m = memory()
		await call(m, 'ana', { type: 'check' })
		expect((await call(m, 'ana', { type: 'vote', candidate: 'ben' }, T0 + 1000)).status).toBe(200)
		expect(m.state.hostUid).toBe('host')
		m.state.seenAt = { ...m.state.seenAt, ana: T0 + 2000, ben: T0 + 2000 }
		const last = await call(m, 'ben', { type: 'vote', candidate: 'ben' }, T0 + 2000)
		expect(last).toMatchObject({ status: 200, body: { hostUid: 'ben', election: { status: 'done', winner: 'ben' } } })
		expect(m.state).toMatchObject({ hostUid: 'ben', hostName: 'BEN', transfers: 1 })
		await call(m, 'ana', { type: 'check' }, T0 + 3000)
		expect(m.state.transfers).toBe(1)
	})

	it('settles the vote when time runs out', async () => {
		const m = memory()
		await call(m, 'ana', { type: 'check' })
		await call(m, 'ana', { type: 'vote', candidate: 'ana' }, T0 + 1000)
		m.state.seenAt = { ...m.state.seenAt, ana: T0 + VOTE_MS, ben: T0 + VOTE_MS }
		expect((await call(m, 'ben', { type: 'check' }, T0 + VOTE_MS - 1)).body).toMatchObject({ hostUid: 'host' })
		expect((await call(m, 'ben', { type: 'check' }, T0 + VOTE_MS)).body).toMatchObject({ hostUid: 'ana' })
	})

	it('explains why a vote did not count', async () => {
		const m = memory()
		await call(m, 'ana', { type: 'check' })
		await call(m, 'ana', { type: 'vote', candidate: 'ben' }, T0 + 1000)
		expect(await call(m, 'ana', { type: 'vote', candidate: 'ana' }, T0 + 1500)).toMatchObject({
			status: 422,
			body: { error: 'already-voted' },
		})
		expect(await call(m, 'ben', { type: 'vote', candidate: 'host' }, T0 + 1500)).toMatchObject({
			status: 422,
			body: { error: 'not-candidate' },
		})
	})

	it('cancels the vote when the host comes back, and keeps a single host', async () => {
		const m = memory()
		await call(m, 'ana', { type: 'check' })
		m.state.seenAt.host = T0 + 5000
		const reply = await call(m, 'ben', { type: 'check' }, T0 + 6000)
		expect(reply.body).toMatchObject({ hostUid: 'host', election: { status: 'cancelled', outcome: 'host-back' } })
		expect(m.state.transfers).toBe(0)
	})

	it('leaves the host alone when nothing is live', async () => {
		const m = memory()
		m.state.live = false
		const reply = await call(m, 'ana', { type: 'check' })
		expect(reply.body).toMatchObject({ live: false, hostUid: 'host', election: null })
	})

	it('runs a new election if the new host drops out too', async () => {
		const m = memory()
		m.state.seenAt = { host: T0 - 60_000, ana: T0 }
		await call(m, 'ana', { type: 'check' })
		expect(m.state).toMatchObject({ hostUid: 'ana', election: { outcome: 'only-one' } })
		const later = T0 + 120_000
		m.state.seenAt = { host: later, ana: later - OFFLINE_AFTER_MS - 1, ben: later }
		await call(m, 'ben', { type: 'check' }, later)
		expect(m.state.election).toMatchObject({ round: 2, status: 'open', formerHost: 'ana', candidates: ['host', 'ben'] })
	})
})
