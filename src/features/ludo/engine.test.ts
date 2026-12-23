import { describe, expect, it } from 'vitest'
import { BASE, FINISH, LAST_TRACK, TRACK, cellOf, colorsFor, stepsBetween, trackCell } from './board'
import { toTable } from './codec'
import {
	MISSED_LIMIT,
	applyAction,
	currentPlayer,
	emptyTable,
	legalMoves,
	standings,
	type Actor,
	type LudoAction,
	type LudoTable,
} from './engine'

const actor = (uid: string): Actor => ({ uid, name: uid.toUpperCase(), photo: '' })
const diceFrom = (...values: number[]) => {
	let i = 0
	return () => values[i++ % values.length]
}

const act = (table: LudoTable, uid: string, action: LudoAction, now = 1000, dice = diceFrom(1)) => {
	const out = applyAction(table, action, actor(uid), { now, dice })
	if (!out.ok) throw new Error(`${uid} ${action.type}: ${out.error}`)
	return out.table
}

const refuse = (table: LudoTable, uid: string, action: LudoAction, now = 1000, dice = diceFrom(1)) => {
	const out = applyAction(table, action, actor(uid), { now, dice })
	return out.ok ? 'ok' : out.error
}

const hosted = (host: string): LudoTable => ({ ...emptyTable(), hostUid: host })

const seated = (...uids: string[]) => {
	let table = hosted(uids[0])
	for (const uid of uids) table = act(table, uid, { type: 'join' })
	for (const uid of uids.slice(1)) table = act(table, uid, { type: 'ready', ready: true })
	return table
}

const playing = (...uids: string[]) => act(seated(...uids), uids[0], { type: 'start' })

const place = (table: LudoTable, pieces: Record<string, number[]>, turn = 0): LudoTable => ({
	...table,
	match: { ...table.match!, pieces: { ...table.match!.pieces, ...pieces }, turn, dice: null, sixes: 0 },
})

const rollAs = (table: LudoTable, uid: string, value: number, now = 1000) =>
	act(table, uid, { type: 'roll' }, now, () => value)

describe('the board', () => {
	it('has a closed 52-square track and a lane home for every colour', () => {
		expect(TRACK).toHaveLength(52)
		expect(new Set(TRACK.map(c => c.join())).size).toBe(52)
		for (let i = 0; i < 52; i++) {
			const [r1, c1] = TRACK[i]
			const [r2, c2] = TRACK[(i + 1) % 52]
			expect(Math.abs(r1 - r2) + Math.abs(c1 - c2)).toBeLessThanOrEqual(2)
		}
		expect(cellOf('red', 0, 0)).toEqual([6, 1])
		expect(cellOf('red', LAST_TRACK + 1, 0)).toEqual([7, 1])
		expect(stepsBetween(BASE, 0)).toEqual([0])
		expect(stepsBetween(10, 13)).toEqual([11, 12, 13])
	})

	it('seats two players opposite each other', () => {
		expect(colorsFor(2)).toEqual(['red', 'yellow'])
		expect(colorsFor(4)).toEqual(['red', 'green', 'yellow', 'blue'])
	})
})

describe('the lobby', () => {
	it('fills seats up to the limit without making anyone the host', () => {
		let table = act(emptyTable(), 'a', { type: 'join' })
		expect(table.hostUid).toBeNull()
		table = act(act(act(table, 'b', { type: 'join' }), 'c', { type: 'join' }), 'd', { type: 'join' })
		expect(refuse(table, 'e', { type: 'join' })).toBe('full')
		expect(refuse(table, 'a', { type: 'join' })).toBe('already-seated')
		expect(table.events.map(e => e.kind)).toEqual(['join', 'join', 'join', 'join'])
	})

	it('only lets the host change settings, and only to valid values', () => {
		const table = seated('a', 'b', 'c')
		expect(refuse(table, 'b', { type: 'settings', settings: { seats: 3 } })).toBe('not-host')
		expect(refuse(table, 'a', { type: 'settings', settings: { seats: 2 } })).toBe('bad-settings')
		expect(refuse(table, 'a', { type: 'settings', settings: { turnSeconds: 7 as never } })).toBe('bad-settings')
		expect(act(table, 'a', { type: 'settings', settings: { seats: 3, threeSixes: false } }).settings).toMatchObject({
			seats: 3,
			threeSixes: false,
		})
	})

	it('starts only when the host asks, everyone else is ready, and there are two players', () => {
		expect(refuse(seated('a'), 'a', { type: 'start' })).toBe('too-few')
		let table = act(act(hosted('a'), 'a', { type: 'join' }), 'b', { type: 'join' })
		expect(refuse(table, 'a', { type: 'start' })).toBe('not-ready')
		table = act(table, 'b', { type: 'ready', ready: true })
		expect(refuse(table, 'b', { type: 'start' })).toBe('not-host')
		table = act(table, 'a', { type: 'start' })
		expect(table.status).toBe('playing')
		expect(table.match!.colors).toEqual({ a: 'red', b: 'yellow' })
		expect(refuse(table, 'a', { type: 'settings', settings: { seats: 2 } })).toBe('in-progress')
		expect(refuse(table, 'c', { type: 'join' })).toBe('in-progress')
	})

	it('keeps the movie night host in charge after they leave their seat', () => {
		const table = act(seated('a', 'b', 'c'), 'a', { type: 'leave' })
		expect(table.hostUid).toBe('a')
		expect(table.seats.map(s => s.uid)).toEqual(['b', 'c'])
		expect(refuse(table, 'b', { type: 'start' })).toBe('not-host')
		expect(act(act(table, 'c', { type: 'ready', ready: true }), 'a', { type: 'start' }).status).toBe('playing')
	})

	it('never makes the first player to sit down the host', () => {
		let table = act(act(hosted('host'), 'b', { type: 'join' }), 'c', { type: 'join' })
		table = act(table, 'c', { type: 'ready', ready: true })
		expect(refuse(table, 'b', { type: 'start' })).toBe('not-host')
		expect(refuse(table, 'b', { type: 'settings', settings: { turnSeconds: 15 } })).toBe('not-host')
		table = act(table, 'b', { type: 'ready', ready: true })
		table = act(table, 'host', { type: 'start' })
		expect(table.match!.order).toEqual(['b', 'c'])
		expect(refuse(table, 'b', { type: 'lobby' })).toBe('not-host')
		expect(act(table, 'host', { type: 'lobby' }).status).toBe('lobby')
	})
})

describe('rolling and moving', () => {
	it('lets only the current player roll, once', () => {
		const table = playing('a', 'b')
		expect(refuse(table, 'b', { type: 'roll' })).toBe('not-your-turn')
		const rolled = rollAs(table, 'a', 6)
		expect(rolled.match!.dice).toBe(6)
		expect(refuse(rolled, 'a', { type: 'roll' })).toBe('already-rolled')
		expect(refuse(table, 'a', { type: 'move', piece: 0 })).toBe('roll-first')
	})

	it('needs a 6 to leave base and passes the turn when nothing can move', () => {
		const table = rollAs(playing('a', 'b'), 'a', 4)
		expect(currentPlayer(table.match!)).toBe('b')
		expect(table.match!.lastRoll).toMatchObject({ uid: 'a', value: 4, noMove: true })
		expect(table.events.at(-1)!.kind).toBe('no-move')
	})

	it('gives another roll after a 6 and refuses illegal pieces', () => {
		let table = rollAs(playing('a', 'b'), 'a', 6)
		expect(refuse(table, 'a', { type: 'move', piece: 7 })).toBe('illegal-move')
		table = act(table, 'a', { type: 'move', piece: 2 })
		expect(table.match!.pieces.a).toEqual([BASE, BASE, 0, BASE])
		expect(currentPlayer(table.match!)).toBe('a')
		expect(table.match!.lastMove).toMatchObject({ uid: 'a', piece: 2, from: BASE, to: 0 })
	})

	it('forfeits the turn on a third 6 in a row when that rule is on', () => {
		let table = place(playing('a', 'b'), { a: [10, BASE, BASE, BASE] })
		table = act(rollAs(table, 'a', 6), 'a', { type: 'move', piece: 0 })
		table = act(rollAs(table, 'a', 6), 'a', { type: 'move', piece: 0 })
		table = rollAs(table, 'a', 6)
		expect(table.match!.lastRoll).toMatchObject({ forfeited: true })
		expect(currentPlayer(table.match!)).toBe('b')
		expect(table.match!.pieces.a[0]).toBe(22)

		let relaxed = act(seated('a', 'b'), 'a', { type: 'settings', settings: { threeSixes: false } })
		relaxed = place(act(relaxed, 'a', { type: 'start' }), { a: [10, BASE, BASE, BASE] })
		for (let i = 0; i < 3; i++) relaxed = act(rollAs(relaxed, 'a', 6), 'a', { type: 'move', piece: 0 })
		expect(relaxed.match!.pieces.a[0]).toBe(28)
		expect(currentPlayer(relaxed.match!)).toBe('a')
	})

	it('resets the run of sixes when the turn moves on', () => {
		let table = place(playing('a', 'b'), { a: [10, BASE, BASE, BASE], b: [10, BASE, BASE, BASE] })
		table = act(rollAs(table, 'a', 6), 'a', { type: 'move', piece: 0 })
		table = act(rollAs(table, 'a', 2), 'a', { type: 'move', piece: 0 })
		expect(table.match!.sixes).toBe(0)
		expect(currentPlayer(table.match!)).toBe('b')
	})
})

describe('captures and safe squares', () => {
	const greenAt = (redCell: number) => (redCell - 13 + 52) % 52

	it('sends every rival piece on the square back to base and earns a bonus roll', () => {
		let table = playing('a', 'b', 'c')
		const bOn3 = greenAt(3)
		table = place(table, { a: [0, BASE, BASE, BASE], b: [bOn3, bOn3, BASE, BASE] })
		table = act(rollAs(table, 'a', 3), 'a', { type: 'move', piece: 0 })
		expect(table.match!.pieces.b).toEqual([BASE, BASE, BASE, BASE])
		expect(table.match!.lastMove!.captured).toEqual([
			{ uid: 'b', piece: 0, from: bOn3 },
			{ uid: 'b', piece: 1, from: bOn3 },
		])
		expect(table.events.at(-1)!.text).toBe('A sent B back to base.')
		expect(currentPlayer(table.match!)).toBe('a')
	})

	it('does not give a bonus roll for a capture when that rule is off', () => {
		let table = act(seated('a', 'b', 'c'), 'a', { type: 'settings', settings: { captureBonus: false } })
		table = place(act(table, 'a', { type: 'start' }), { a: [0, BASE, BASE, BASE], b: [greenAt(3), BASE, BASE, BASE] })
		table = act(rollAs(table, 'a', 3), 'a', { type: 'move', piece: 0 })
		expect(table.match!.pieces.b[0]).toBe(BASE)
		expect(currentPlayer(table.match!)).toBe('b')
	})

	it('never captures on a starred or start square', () => {
		let table = playing('a', 'b', 'c')
		table = place(table, { a: [5, BASE, BASE, BASE], b: [greenAt(8), BASE, BASE, BASE] })
		table = act(rollAs(table, 'a', 3), 'a', { type: 'move', piece: 0 })
		expect(trackCell('red', table.match!.pieces.a[0])).toBe(8)
		expect(table.match!.pieces.b[0]).toBe(greenAt(8))
		expect(table.match!.lastMove!.captured).toEqual([])

		let start = place(playing('a', 'b', 'c'), { a: [BASE, BASE, BASE, BASE], b: [greenAt(0), BASE, BASE, BASE] })
		start = act(rollAs(start, 'a', 6), 'a', { type: 'move', piece: 0 })
		expect(start.match!.pieces.b[0]).toBe(greenAt(0))
	})

	it('never captures pieces in a home lane or your own pieces', () => {
		let table = place(playing('a', 'b'), { a: [2, 5, BASE, BASE] })
		table = act(rollAs(table, 'a', 3), 'a', { type: 'move', piece: 0 })
		expect(table.match!.pieces.a).toEqual([5, 5, BASE, BASE])
	})
})

describe('going home and winning', () => {
	it('needs an exact roll to reach home', () => {
		const table = place(playing('a', 'b'), { a: [53, FINISH, FINISH, FINISH] })
		expect(legalMoves(table.match!, 'a', 4)).toEqual([])
		expect(legalMoves(table.match!, 'a', 3)).toEqual([0])
	})

	it('wins with all four home and ends the game', () => {
		let table = place(playing('a', 'b'), { a: [53, FINISH, FINISH, FINISH] })
		table = act(rollAs(table, 'a', 3), 'a', { type: 'move', piece: 0 })
		expect(table.status).toBe('done')
		expect(table.match!.winner).toBe('a')
		expect(table.events.map(e => e.kind).slice(-2)).toEqual(['home', 'win'])
		expect(standings(table.match!)[0]).toBe('a')
	})

	it('gives a bonus roll for reaching home only when that rule is on', () => {
		const home = place(playing('a', 'b'), { a: [53, 10, BASE, BASE] })
		expect(currentPlayer(act(rollAs(home, 'a', 3), 'a', { type: 'move', piece: 0 }).match!)).toBe('a')
		let off = act(seated('a', 'b'), 'a', { type: 'settings', settings: { homeBonus: false } })
		off = place(act(off, 'a', { type: 'start' }), { a: [53, 10, BASE, BASE] })
		expect(currentPlayer(act(rollAs(off, 'a', 3), 'a', { type: 'move', piece: 0 }).match!)).toBe('b')
	})
})

describe('timeouts, leaving and recovering abandoned games', () => {
	it('only times a turn out once its clock has run, and removes someone after three misses', () => {
		let table = playing('a', 'b', 'c')
		const ends = table.match!.turnEndsAt
		expect(refuse(table, 'b', { type: 'timeout' }, ends - 1)).toBe('too-early')
		for (let i = 0; i < MISSED_LIMIT - 1; i++) {
			table = act(table, 'b', { type: 'timeout' }, table.match!.turnEndsAt)
			table = act(table, 'b', { type: 'timeout' }, table.match!.turnEndsAt)
			table = act(table, 'b', { type: 'timeout' }, table.match!.turnEndsAt)
		}
		expect(table.match!.missed.a).toBe(MISSED_LIMIT - 1)
		table = act(table, 'b', { type: 'timeout' }, table.match!.turnEndsAt)
		expect(table.match!.order).toEqual(['b', 'c'])
		expect(table.seats.map(s => s.uid)).toEqual(['b', 'c'])
		expect(table.hostUid).toBe('a')
		expect(table.events.at(-1)!.kind).toBe('removed')
	})

	it('forgives missed turns once the player acts again', () => {
		let table = playing('a', 'b')
		table = act(table, 'b', { type: 'timeout' }, table.match!.turnEndsAt)
		table = act(table, 'b', { type: 'timeout' }, table.match!.turnEndsAt)
		expect(table.match!.missed.a).toBe(1)
		table = rollAs(table, 'a', 2)
		expect(table.match!.missed.a).toBe(0)
	})

	it('carries on when someone leaves, and declares a winner when one player is left', () => {
		let table = act(playing('a', 'b', 'c'), 'b', { type: 'leave' })
		expect(table.match!.order).toEqual(['a', 'c'])
		expect(currentPlayer(table.match!)).toBe('a')
		table = act(table, 'c', { type: 'leave' })
		expect(table.status).toBe('done')
		expect(table.match!.winner).toBe('a')
	})

	it('passes the turn on when the current player leaves', () => {
		const table = act(rollAs(playing('a', 'b', 'c'), 'a', 6), 'a', { type: 'leave' })
		expect(currentPlayer(table.match!)).toBe('b')
		expect(table.match!.dice).toBeNull()
	})

	it('lets only the host end a game', () => {
		const table = playing('a', 'b')
		expect(refuse(table, 'b', { type: 'lobby' })).toBe('not-host')
		const lobby = act(table, 'a', { type: 'lobby' })
		expect(lobby.status).toBe('lobby')
		expect(lobby.seats.every(s => !s.ready)).toBe(true)
	})
})

describe('rematches', () => {
	const finished = () => {
		const table = place(playing('a', 'b', 'c'), { a: [53, FINISH, FINISH, FINISH] })
		return act(rollAs(table, 'a', 3), 'a', { type: 'move', piece: 0 })
	}

	it('starts a new match once everyone votes, keeping seats and settings', () => {
		let table = finished()
		expect(refuse(table, 'zed', { type: 'rematch' })).toBe('not-seated')
		table = act(act(table, 'a', { type: 'rematch' }), 'b', { type: 'rematch' })
		expect(table.status).toBe('done')
		expect(table.rematch).toEqual(['a', 'b'])
		table = act(table, 'c', { type: 'rematch' })
		expect(table.status).toBe('playing')
		expect(table.match!.order).toEqual(['a', 'b', 'c'])
		expect(
			Object.values(table.match!.pieces)
				.flat()
				.every(p => p === BASE),
		).toBe(true)
	})

	it('starts the rematch when the last holdout leaves instead', () => {
		let table = act(act(finished(), 'a', { type: 'rematch' }), 'b', { type: 'rematch' })
		table = act(table, 'c', { type: 'leave' })
		expect(table.status).toBe('done')
		table = act(table, 'a', { type: 'rematch' })
		expect(table.status).toBe('playing')
	})
})

describe('the action counter and stored data', () => {
	it('counts every accepted action and keeps a short event log', () => {
		let table = playing('a', 'b')
		const before = table.seq
		table = rollAs(table, 'a', 3)
		expect(table.seq).toBe(before + 1)
		let busy = playing('a', 'b', 'c', 'd')
		for (let i = 0; i < 8; i++) busy = act(busy, 'b', { type: 'timeout' }, busy.match!.turnEndsAt)
		expect(busy.status).toBe('playing')
		expect(busy.events).toHaveLength(12)
		expect(busy.events.at(-1)!.kind).toBe('timeout')
	})

	it('reads back exactly what it stores, and survives junk', () => {
		const table = act(rollAs(playing('a', 'b', 'c'), 'a', 6), 'a', { type: 'move', piece: 1 })
		expect(toTable(JSON.parse(JSON.stringify(table)))).toEqual(table)
		expect(toTable(null)).toEqual(emptyTable())
		expect(toTable({ status: 'playing', seats: [{ nope: 1 }], settings: { seats: 9 } }).status).toBe('lobby')
	})
})

describe('full games played at random', () => {
	const seeded = (seed: number) => () => {
		seed = (seed * 1103515245 + 12345) % 2 ** 31
		return seed / 2 ** 31
	}

	const playOut = (players: string[], seed: number) => {
		const random = seeded(seed)
		let table = playing(...players)
		let now = 1000
		let turns = 0
		const dice = () => 1 + Math.floor(random() * 6)
		while (table.status === 'playing' && turns < 5000) {
			turns++
			now += 1000
			const match = table.match!
			const me = currentPlayer(match)!
			const step = random()
			let out
			if (step < 0.01) out = applyAction(table, { type: 'timeout' }, actor(players[0]), { now: match.turnEndsAt, dice })
			else if (match.dice === null) out = applyAction(table, { type: 'roll' }, actor(me), { now, dice })
			else {
				const moves = legalMoves(match, me, match.dice)
				out = applyAction(table, { type: 'move', piece: moves[Math.floor(random() * moves.length)] }, actor(me), {
					now,
					dice,
				})
			}
			expect(out.ok).toBe(true)
			if (!out.ok) break
			const before = table
			table = out.table
			check(before, table)
		}
		return { table, turns }
	}

	const check = (before: LudoTable, after: LudoTable) => {
		expect(after.seq).toBe(before.seq + 1)
		const match = after.match!
		for (const uid of match.order) {
			expect(match.pieces[uid]).toHaveLength(4)
			for (const p of match.pieces[uid]) expect(p === BASE || (p >= 0 && p <= FINISH)).toBe(true)
		}
		if (after.status === 'playing') {
			expect(match.turn).toBeGreaterThanOrEqual(0)
			expect(match.turn).toBeLessThan(match.order.length)
			const move = match.lastMove
			if (move && move.seq === after.seq && move.to !== FINISH) {
				const color = match.colors[move.uid]
				const cell = trackCell(color, move.to)
				const unsafe = cell !== null && ![0, 8, 13, 21, 26, 34, 39, 47].includes(cell)
				if (unsafe)
					for (const other of match.order.filter(u => u !== move.uid))
						expect(match.pieces[other].some(p => trackCell(match.colors[other], p) === cell)).toBe(false)
			}
		}
	}

	for (const players of [
		['a', 'b'],
		['a', 'b', 'c'],
		['a', 'b', 'c', 'd'],
	])
		it(`finishes ${players.length}-player games with a single winner and a consistent board`, () => {
			for (let seed = 1; seed <= 25; seed++) {
				const { table } = playOut(players, seed * 7919)
				expect(table.status).toBe('done')
				const match = table.match!
				const winners = match.order.filter(u => match.pieces[u].every(p => p === FINISH))
				expect(winners.length <= 1).toBe(true)
				expect(match.winner).not.toBeNull()
				expect(standings(match)[0]).toBe(match.winner)
			}
		}, 30_000)
})
