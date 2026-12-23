import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { handleLudo, rollDie } = await import('./ludo')
const { emptyTable } = await import('@/features/ludo/engine')
type Table = ReturnType<typeof emptyTable>

const memoryStore = (members: string[], firstHost = members[0]) => {
	let table: Table = emptyTable()
	let host = firstHost
	let queue = Promise.resolve()
	let writes = 0
	return {
		get table() {
			return table
		},
		get writes() {
			return writes
		},
		handOver(to: string) {
			host = to
		},
		store: {
			member: async (_night: string, uid: string) =>
				members.includes(uid) ? { host, actor: { uid, name: uid.toUpperCase(), photo: '' } } : null,
			transact: (_night: string, update: (t: Table) => Table) => {
				const run = queue.then(async () => {
					await new Promise(r => setTimeout(r, 1))
					const next = update(structuredClone(table))
					table = next
					writes++
					return next
				})
				queue = run.then(
					() => undefined,
					() => undefined,
				)
				return run
			},
		},
	}
}

const deps = (memory: ReturnType<typeof memoryStore>, dice = () => 6) => ({
	store: memory.store,
	now: () => 5000,
	dice,
})

const send = (
	memory: ReturnType<typeof memoryStore>,
	uid: string,
	action: object,
	seq = memory.table.seq,
	dice?: () => number,
) => handleLudo(uid, { nightId: 'night1', seq, action }, deps(memory, dice))

const startTwo = async (memory: ReturnType<typeof memoryStore>) => {
	await send(memory, 'ana', { type: 'join' })
	await send(memory, 'ben', { type: 'join' })
	await send(memory, 'ben', { type: 'ready', ready: true })
	await send(memory, 'ana', { type: 'start' })
}

describe('the Ludo server', () => {
	it('refuses people outside the movie night and malformed requests', async () => {
		const memory = memoryStore(['ana'])
		expect((await send(memory, 'eve', { type: 'join' })).status).toBe(403)
		expect((await handleLudo('ana', { nightId: '../x', seq: 0, action: { type: 'join' } }, deps(memory))).status).toBe(
			400,
		)
		expect((await send(memory, 'ana', { type: 'move', piece: 9 })).status).toBe(400)
		expect((await send(memory, 'ana', { type: 'teleport' })).status).toBe(400)
		expect(memory.writes).toBe(0)
	})

	it('rolls the dice on the server, whatever the browser sends', async () => {
		const memory = memoryStore(['ana', 'ben'])
		await startTwo(memory)
		const reply = await handleLudo(
			'ana',
			{ nightId: 'night1', seq: memory.table.seq, action: { type: 'roll', value: 6 } },
			deps(memory, () => 2),
		)
		expect(reply.status).toBe(200)
		expect(memory.table.match!.lastRoll!.value).toBe(2)
	})

	it('turns away a stale action and tells the browser the current count', async () => {
		const memory = memoryStore(['ana', 'ben'])
		await startTwo(memory)
		const old = memory.table.seq - 1
		const reply = await send(memory, 'ana', { type: 'roll' }, old)
		expect(reply).toMatchObject({ status: 409, body: { error: 'stale', seq: memory.table.seq } })
	})

	it('accepts only one of two identical clicks sent at the same moment', async () => {
		const memory = memoryStore(['ana', 'ben'])
		await startTwo(memory)
		const seq = memory.table.seq
		const replies = await Promise.all([
			send(memory, 'ana', { type: 'roll' }, seq),
			send(memory, 'ana', { type: 'roll' }, seq),
		])
		expect(replies.map(r => r.status).sort()).toEqual([200, 409])
		expect(memory.table.seq).toBe(seq + 1)
	})

	it('lets only one of two players acting at once win, and keeps the table consistent', async () => {
		const memory = memoryStore(['ana', 'ben', 'cat', 'dan', 'eli'])
		const seq = memory.table.seq
		const replies = await Promise.all(
			['ana', 'ben', 'cat', 'dan', 'eli'].map(uid => send(memory, uid, { type: 'join' }, seq)),
		)
		expect(replies.filter(r => r.status === 200)).toHaveLength(1)
		expect(memory.table.seats).toHaveLength(1)
	})

	it('explains why an action breaks the rules', async () => {
		const memory = memoryStore(['ana', 'ben'])
		await startTwo(memory)
		expect(await send(memory, 'ben', { type: 'roll' })).toMatchObject({ status: 422, body: { error: 'not-your-turn' } })
	})

	it('lets only the movie night host start or end a game, whoever sat down first', async () => {
		const memory = memoryStore(['host', 'ana', 'ben'], 'host')
		await send(memory, 'ana', { type: 'join' })
		await send(memory, 'ben', { type: 'join' })
		await send(memory, 'ben', { type: 'ready', ready: true })
		await send(memory, 'ana', { type: 'ready', ready: true })
		expect(memory.table.hostUid).toBe('host')
		expect(await send(memory, 'ana', { type: 'start' })).toMatchObject({ status: 422, body: { error: 'not-host' } })
		expect((await send(memory, 'host', { type: 'start' })).status).toBe(200)
		expect(memory.table.match!.order).toEqual(['ana', 'ben'])
		expect(await send(memory, 'ana', { type: 'lobby' })).toMatchObject({ status: 422, body: { error: 'not-host' } })
		expect((await send(memory, 'ana', { type: 'roll' })).status).toBe(200)
		expect((await send(memory, 'host', { type: 'lobby' })).status).toBe(200)
		expect(memory.table.status).toBe('lobby')
	})

	it('moves Ludo control to a newly elected host straight away', async () => {
		const memory = memoryStore(['ana', 'ben'])
		await startTwo(memory)
		memory.handOver('ben')
		expect(await send(memory, 'ana', { type: 'lobby' })).toMatchObject({ status: 422, body: { error: 'not-host' } })
		expect((await send(memory, 'ben', { type: 'lobby' })).status).toBe(200)
		expect(memory.table.hostUid).toBe('ben')
	})

	it('only ever rolls 1 to 6', () => {
		const seen = new Set(Array.from({ length: 600 }, rollDie))
		expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6])
	})
})
