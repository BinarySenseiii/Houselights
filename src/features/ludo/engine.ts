import { BASE, FINISH, PIECES, colorsFor, destination, isSafeProgress, trackCell, type LudoColor } from './board'

export const TURN_CHOICES = [15, 30, 60] as const
export const SEAT_CHOICES = [2, 3, 4] as const
export const MISSED_LIMIT = 3
export const EVENT_LIMIT = 12

export interface LudoSettings {
	seats: (typeof SEAT_CHOICES)[number]
	turnSeconds: (typeof TURN_CHOICES)[number]
	threeSixes: boolean
	captureBonus: boolean
	homeBonus: boolean
}

export const DEFAULT_SETTINGS: LudoSettings = {
	seats: 4,
	turnSeconds: 30,
	threeSixes: true,
	captureBonus: true,
	homeBonus: true,
}

export interface LudoSeat {
	uid: string
	name: string
	photo: string
	ready: boolean
}

export type LudoStatus = 'lobby' | 'playing' | 'done'

export interface CapturedPiece {
	uid: string
	piece: number
	from: number
}

export interface LudoMove {
	uid: string
	piece: number
	from: number
	to: number
	captured: CapturedPiece[]
	seq: number
}

export interface LudoRoll {
	uid: string
	value: number
	seq: number
	forfeited: boolean
	noMove: boolean
}

export type LudoEventKind =
	| 'join'
	| 'leave'
	| 'start'
	| 'capture'
	| 'home'
	| 'win'
	| 'forfeit'
	| 'no-move'
	| 'timeout'
	| 'removed'
	| 'rematch'
	| 'lobby'

export interface LudoEvent {
	seq: number
	kind: LudoEventKind
	uid: string
	text: string
	at: number
}

export interface LudoMatch {
	order: string[]
	colors: Record<string, LudoColor>
	pieces: Record<string, number[]>
	turn: number
	dice: number | null
	sixes: number
	turnEndsAt: number
	lastRoll: LudoRoll | null
	lastMove: LudoMove | null
	missed: Record<string, number>
	winner: string | null
	startedAt: number
	endedAt: number | null
}

export interface LudoTable {
	status: LudoStatus
	seq: number
	hostUid: string | null
	settings: LudoSettings
	seats: LudoSeat[]
	match: LudoMatch | null
	rematch: string[]
	events: LudoEvent[]
}

export type LudoAction =
	| { type: 'join' }
	| { type: 'leave' }
	| { type: 'ready'; ready: boolean }
	| { type: 'settings'; settings: Partial<LudoSettings> }
	| { type: 'start' }
	| { type: 'roll' }
	| { type: 'move'; piece: number }
	| { type: 'timeout' }
	| { type: 'rematch' }
	| { type: 'lobby' }

export type LudoError =
	| 'not-seated'
	| 'already-seated'
	| 'full'
	| 'in-progress'
	| 'not-host'
	| 'not-playing'
	| 'not-your-turn'
	| 'already-rolled'
	| 'roll-first'
	| 'illegal-move'
	| 'not-ready'
	| 'too-few'
	| 'too-early'
	| 'bad-settings'
	| 'not-finished'

export interface Actor {
	uid: string
	name: string
	photo: string
}

export interface Context {
	now: number
	dice: () => number
}

export type Outcome = { ok: true; table: LudoTable } | { ok: false; error: LudoError }

export const emptyTable = (): LudoTable => ({
	status: 'lobby',
	seq: 0,
	hostUid: null,
	settings: { ...DEFAULT_SETTINGS },
	seats: [],
	match: null,
	rematch: [],
	events: [],
})

const fail = (error: LudoError): Outcome => ({ ok: false, error })

const nameIn = (table: LudoTable, uid: string) => table.seats.find(s => s.uid === uid)?.name ?? 'Someone'

const isSeated = (table: LudoTable, uid: string) => table.seats.some(s => s.uid === uid)

export const currentPlayer = (match: LudoMatch) => match.order[match.turn] ?? null

export const legalMoves = (match: LudoMatch, uid: string, dice: number) =>
	(match.pieces[uid] ?? []).flatMap((p, i) => (destination(p, dice) === null ? [] : [i]))

export const homeCount = (match: LudoMatch, uid: string) => (match.pieces[uid] ?? []).filter(p => p === FINISH).length

export const progressOf = (match: LudoMatch, uid: string) =>
	(match.pieces[uid] ?? []).reduce((sum, p) => sum + (p === BASE ? 0 : p + 1), 0) / (PIECES * (FINISH + 1))

export const standings = (match: LudoMatch) =>
	[...match.order].sort((a, b) => {
		if (a === match.winner) return -1
		if (b === match.winner) return 1
		return homeCount(match, b) - homeCount(match, a) || progressOf(match, b) - progressOf(match, a)
	})

const commit = (table: LudoTable, next: Omit<LudoTable, 'seq'>, events: Omit<LudoEvent, 'seq'>[] = []): Outcome => {
	const seq = table.seq + 1
	const stamped = events.map(e => ({ ...e, seq }))
	return { ok: true, table: { ...next, seq, events: [...next.events, ...stamped].slice(-EVENT_LIMIT) } }
}

const freshMatch = (seats: LudoSeat[], settings: LudoSettings, now: number): LudoMatch => {
	const order = seats.map(s => s.uid)
	const palette = colorsFor(order.length)
	return {
		order,
		colors: Object.fromEntries(order.map((uid, i) => [uid, palette[i]])),
		pieces: Object.fromEntries(order.map(uid => [uid, Array(PIECES).fill(BASE)])),
		turn: 0,
		dice: null,
		sixes: 0,
		turnEndsAt: now + settings.turnSeconds * 1000,
		lastRoll: null,
		lastMove: null,
		missed: {},
		winner: null,
		startedAt: now,
		endedAt: null,
	}
}

const passTurn = (match: LudoMatch, settings: LudoSettings, now: number): LudoMatch => ({
	...match,
	turn: (match.turn + 1) % match.order.length,
	dice: null,
	sixes: 0,
	turnEndsAt: now + settings.turnSeconds * 1000,
})

const withoutPlayer = (table: LudoTable, uid: string, now: number) => {
	const match = table.match!
	const index = match.order.indexOf(uid)
	const order = match.order.filter(u => u !== uid)
	const keep = <T>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([k]) => k !== uid))
	const base = { ...match, order, pieces: keep(match.pieces), colors: keep(match.colors), missed: keep(match.missed) }
	if (order.length < 2)
		return { match: { ...base, turn: 0, dice: null, winner: order[0] ?? null, endedAt: now }, over: true }
	const wasTurn = match.turn === index
	const turn = wasTurn ? index % order.length : match.turn > index ? match.turn - 1 : match.turn
	return {
		match: {
			...base,
			turn,
			dice: wasTurn ? null : match.dice,
			sixes: wasTurn ? 0 : match.sixes,
			turnEndsAt: wasTurn ? now + table.settings.turnSeconds * 1000 : match.turnEndsAt,
		},
		over: false,
	}
}

const removeFromMatch = (
	table: LudoTable,
	uid: string,
	now: number,
	event: Omit<LudoEvent, 'seq'>,
	seats: LudoSeat[],
): Outcome => {
	const { match, over } = withoutPlayer(table, uid, now)
	const events = [event]
	if (over && match.winner)
		events.push({
			kind: 'win',
			uid: match.winner,
			text: `${nameIn(table, match.winner)} wins: everyone else left.`,
			at: now,
		})
	return commit(table, { ...table, seats, match, status: over ? 'done' : 'playing', rematch: [] }, events)
}

const validSettings = (s: LudoSettings) =>
	(SEAT_CHOICES as readonly number[]).includes(s.seats) &&
	(TURN_CHOICES as readonly number[]).includes(s.turnSeconds) &&
	typeof s.threeSixes === 'boolean' &&
	typeof s.captureBonus === 'boolean' &&
	typeof s.homeBonus === 'boolean'

export function applyAction(table: LudoTable, action: LudoAction, actor: Actor, ctx: Context): Outcome {
	const { now } = ctx
	const me = actor.uid
	const seated = isSeated(table, me)
	const isHost = table.hostUid === me

	switch (action.type) {
		case 'join': {
			if (seated) return fail('already-seated')
			if (table.status === 'playing') return fail('in-progress')
			if (table.seats.length >= table.settings.seats) return fail('full')
			const seat = {
				uid: me,
				name: actor.name.slice(0, 50) || 'Player',
				photo: actor.photo.slice(0, 2000),
				ready: false,
			}
			return commit(table, { ...table, seats: [...table.seats, seat], hostUid: table.hostUid ?? me }, [
				{ kind: 'join', uid: me, text: `${seat.name} took a seat.`, at: now },
			])
		}

		case 'leave': {
			if (!seated) return fail('not-seated')
			const seats = table.seats.filter(s => s.uid !== me)
			const hostUid = isHost ? (seats[0]?.uid ?? null) : table.hostUid
			const event = { kind: 'leave' as const, uid: me, text: `${nameIn(table, me)} left the table.`, at: now }
			if (seats.length === 0)
				return commit(table, { ...emptyTable(), settings: table.settings, events: table.events }, [event])
			if (table.status === 'playing' && table.match?.order.includes(me))
				return removeFromMatch({ ...table, hostUid }, me, now, event, seats)
			return commit(table, { ...table, seats, hostUid, rematch: table.rematch.filter(u => u !== me) }, [event])
		}

		case 'ready': {
			if (!seated) return fail('not-seated')
			if (table.status !== 'lobby') return fail('in-progress')
			return commit(table, {
				...table,
				seats: table.seats.map(s => (s.uid === me ? { ...s, ready: !!action.ready } : s)),
			})
		}

		case 'settings': {
			if (!isHost) return fail('not-host')
			if (table.status !== 'lobby') return fail('in-progress')
			const settings = { ...table.settings, ...action.settings }
			if (!validSettings(settings) || settings.seats < table.seats.length) return fail('bad-settings')
			return commit(table, { ...table, settings })
		}

		case 'start': {
			if (!isHost) return fail('not-host')
			if (table.status !== 'lobby') return fail('in-progress')
			if (table.seats.length < 2) return fail('too-few')
			if (table.seats.some(s => s.uid !== me && !s.ready)) return fail('not-ready')
			return commit(
				table,
				{ ...table, status: 'playing', match: freshMatch(table.seats, table.settings, now), rematch: [] },
				[{ kind: 'start', uid: me, text: `${nameIn(table, me)} started the game.`, at: now }],
			)
		}

		case 'roll': {
			const match = table.match
			if (table.status !== 'playing' || !match) return fail('not-playing')
			if (currentPlayer(match) !== me) return fail('not-your-turn')
			if (match.dice !== null) return fail('already-rolled')
			const value = ctx.dice()
			const seq = table.seq + 1
			const sixes = value === 6 ? match.sixes + 1 : 0
			const missed = { ...match.missed, [me]: 0 }
			const name = nameIn(table, me)
			if (table.settings.threeSixes && sixes >= 3) {
				const next = passTurn(
					{ ...match, missed, lastRoll: { uid: me, value, seq, forfeited: true, noMove: false } },
					table.settings,
					now,
				)
				return commit(table, { ...table, match: next }, [
					{ kind: 'forfeit', uid: me, text: `${name} rolled three 6s in a row and lost the turn.`, at: now },
				])
			}
			const rolled = { ...match, missed, sixes, lastRoll: { uid: me, value, seq, forfeited: false, noMove: false } }
			if (legalMoves(match, me, value).length === 0) {
				const next = passTurn({ ...rolled, lastRoll: { ...rolled.lastRoll, noMove: true } }, table.settings, now)
				return commit(table, { ...table, match: next }, [
					{ kind: 'no-move', uid: me, text: `${name} rolled ${value} but had no move.`, at: now },
				])
			}
			return commit(table, {
				...table,
				match: { ...rolled, dice: value, turnEndsAt: now + table.settings.turnSeconds * 1000 },
			})
		}

		case 'move': {
			const match = table.match
			if (table.status !== 'playing' || !match) return fail('not-playing')
			if (currentPlayer(match) !== me) return fail('not-your-turn')
			if (match.dice === null) return fail('roll-first')
			const dice = match.dice
			if (!Number.isInteger(action.piece) || !legalMoves(match, me, dice).includes(action.piece))
				return fail('illegal-move')
			const color = match.colors[me]
			const from = match.pieces[me][action.piece]
			const to = destination(from, dice)!
			const pieces = { ...match.pieces, [me]: match.pieces[me].map((p, i) => (i === action.piece ? to : p)) }
			const captured: CapturedPiece[] = []
			const name = nameIn(table, me)
			const events: Omit<LudoEvent, 'seq'>[] = []

			if (!isSafeProgress(color, to)) {
				const cell = trackCell(color, to)
				for (const other of match.order) {
					if (other === me) continue
					const otherColor = match.colors[other]
					pieces[other] = pieces[other].map((p, i) => {
						if (trackCell(otherColor, p) !== cell) return p
						captured.push({ uid: other, piece: i, from: p })
						return BASE
					})
				}
				const victims = [...new Set(captured.map(c => nameIn(table, c.uid)))]
				if (victims.length)
					events.push({
						kind: 'capture',
						uid: me,
						text: `${name} sent ${victims.join(' and ')} back to base.`,
						at: now,
					})
			}
			const home = to === FINISH
			if (home) events.push({ kind: 'home', uid: me, text: `${name} brought a piece home.`, at: now })

			const seq = table.seq + 1
			const lastMove = { uid: me, piece: action.piece, from, to, captured, seq }
			const moved = { ...match, pieces, lastMove }

			if (pieces[me].every(p => p === FINISH)) {
				events.push({ kind: 'win', uid: me, text: `${name} wins!`, at: now })
				return commit(
					table,
					{ ...table, status: 'done', match: { ...moved, dice: null, winner: me, endedAt: now } },
					events,
				)
			}

			const again =
				dice === 6 || (captured.length > 0 && table.settings.captureBonus) || (home && table.settings.homeBonus)
			const next = again
				? {
						...moved,
						dice: null,
						sixes: dice === 6 ? match.sixes : 0,
						turnEndsAt: now + table.settings.turnSeconds * 1000,
					}
				: passTurn(moved, table.settings, now)
			return commit(table, { ...table, match: next }, events)
		}

		case 'timeout': {
			const match = table.match
			if (table.status !== 'playing' || !match) return fail('not-playing')
			if (now < match.turnEndsAt) return fail('too-early')
			const slow = currentPlayer(match)!
			const misses = (match.missed[slow] ?? 0) + 1
			const name = nameIn(table, slow)
			if (misses >= MISSED_LIMIT) {
				const seats = table.seats.filter(s => s.uid !== slow)
				const hostUid = table.hostUid === slow ? (seats[0]?.uid ?? null) : table.hostUid
				return removeFromMatch(
					{ ...table, hostUid },
					slow,
					now,
					{
						kind: 'removed',
						uid: slow,
						text: `${name} missed ${MISSED_LIMIT} turns and left the table.`,
						at: now,
					},
					seats,
				)
			}
			const next = passTurn({ ...match, missed: { ...match.missed, [slow]: misses } }, table.settings, now)
			return commit(table, { ...table, match: next }, [
				{ kind: 'timeout', uid: slow, text: `${name} ran out of time.`, at: now },
			])
		}

		case 'rematch': {
			if (!seated) return fail('not-seated')
			if (table.status !== 'done') return fail('not-finished')
			const rematch = table.rematch.includes(me) ? table.rematch : [...table.rematch, me]
			const everyone = table.seats.length >= 2 && table.seats.every(s => rematch.includes(s.uid))
			if (!everyone) return commit(table, { ...table, rematch })
			return commit(
				table,
				{ ...table, status: 'playing', match: freshMatch(table.seats, table.settings, now), rematch: [] },
				[{ kind: 'rematch', uid: me, text: 'Rematch! Everyone is back at the table.', at: now }],
			)
		}

		case 'lobby': {
			if (!isHost) return fail('not-host')
			if (table.status === 'lobby') return fail('not-playing')
			return commit(
				table,
				{ ...table, status: 'lobby', match: null, rematch: [], seats: table.seats.map(s => ({ ...s, ready: false })) },
				[{ kind: 'lobby', uid: me, text: `${nameIn(table, me)} took everyone back to the lobby.`, at: now }],
			)
		}
	}
}
