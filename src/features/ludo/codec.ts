import { LUDO_COLORS, type LudoColor } from './board'
import {
	DEFAULT_SETTINGS,
	SEAT_CHOICES,
	TURN_CHOICES,
	emptyTable,
	type LudoEvent,
	type LudoMatch,
	type LudoSeat,
	type LudoSettings,
	type LudoTable,
} from './engine'

type Raw = Record<string, unknown>

const obj = (v: unknown): Raw | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null)
const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const bool = (v: unknown, fallback = false) => (typeof v === 'boolean' ? v : fallback)
const list = (v: unknown) => (Array.isArray(v) ? v : [])
const strings = (v: unknown) => list(v).filter((s): s is string => typeof s === 'string')

const toSettings = (v: unknown): LudoSettings => {
	const s = obj(v) ?? {}
	const seats = num(s.seats, DEFAULT_SETTINGS.seats)
	const turnSeconds = num(s.turnSeconds, DEFAULT_SETTINGS.turnSeconds)
	return {
		seats: (SEAT_CHOICES as readonly number[]).includes(seats)
			? (seats as LudoSettings['seats'])
			: DEFAULT_SETTINGS.seats,
		turnSeconds: (TURN_CHOICES as readonly number[]).includes(turnSeconds)
			? (turnSeconds as LudoSettings['turnSeconds'])
			: DEFAULT_SETTINGS.turnSeconds,
		threeSixes: bool(s.threeSixes, DEFAULT_SETTINGS.threeSixes),
		captureBonus: bool(s.captureBonus, DEFAULT_SETTINGS.captureBonus),
		homeBonus: bool(s.homeBonus, DEFAULT_SETTINGS.homeBonus),
	}
}

const toSeat = (v: unknown): LudoSeat | null => {
	const s = obj(v)
	if (!s || typeof s.uid !== 'string') return null
	return { uid: s.uid, name: str(s.name, 'Player'), photo: str(s.photo), ready: bool(s.ready) }
}

const toEvent = (v: unknown): LudoEvent | null => {
	const e = obj(v)
	if (!e || typeof e.kind !== 'string') return null
	return { seq: num(e.seq), kind: e.kind as LudoEvent['kind'], uid: str(e.uid), text: str(e.text), at: num(e.at) }
}

const record = <T>(v: unknown, read: (x: unknown) => T | null) =>
	Object.fromEntries(
		Object.entries(obj(v) ?? {}).flatMap(([k, x]) => {
			const value = read(x)
			return value === null ? [] : [[k, value]]
		}),
	) as Record<string, T>

const toMatch = (v: unknown): LudoMatch | null => {
	const m = obj(v)
	if (!m) return null
	const roll = obj(m.lastRoll)
	const move = obj(m.lastMove)
	return {
		order: strings(m.order),
		colors: record(m.colors, x => ((LUDO_COLORS as readonly string[]).includes(x as string) ? (x as LudoColor) : null)),
		pieces: record(m.pieces, x => (Array.isArray(x) ? x.map(p => num(p, -1)) : null)),
		turn: num(m.turn),
		dice: m.dice === null || m.dice === undefined ? null : num(m.dice),
		sixes: num(m.sixes),
		turnEndsAt: num(m.turnEndsAt),
		lastRoll: roll
			? {
					uid: str(roll.uid),
					value: num(roll.value),
					seq: num(roll.seq),
					forfeited: bool(roll.forfeited),
					noMove: bool(roll.noMove),
				}
			: null,
		lastMove: move
			? {
					uid: str(move.uid),
					piece: num(move.piece),
					from: num(move.from),
					to: num(move.to),
					seq: num(move.seq),
					captured: list(move.captured).flatMap(c => {
						const x = obj(c)
						return x ? [{ uid: str(x.uid), piece: num(x.piece), from: num(x.from) }] : []
					}),
				}
			: null,
		missed: record(m.missed, x => (typeof x === 'number' ? x : null)),
		winner: typeof m.winner === 'string' ? m.winner : null,
		startedAt: num(m.startedAt),
		endedAt: typeof m.endedAt === 'number' ? m.endedAt : null,
	}
}

export const toTable = (data: unknown): LudoTable => {
	const d = obj(data)
	if (!d) return emptyTable()
	const status = d.status === 'playing' || d.status === 'done' ? d.status : 'lobby'
	const match = toMatch(d.match)
	return {
		status: status !== 'lobby' && !match ? 'lobby' : status,
		seq: num(d.seq),
		hostUid: typeof d.hostUid === 'string' ? d.hostUid : null,
		settings: toSettings(d.settings),
		seats: list(d.seats)
			.map(toSeat)
			.filter((s): s is LudoSeat => !!s),
		match,
		rematch: strings(d.rematch),
		events: list(d.events)
			.map(toEvent)
			.filter((e): e is LudoEvent => !!e),
	}
}
