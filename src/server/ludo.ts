import 'server-only'
import { randomInt } from 'node:crypto'
import { FieldValue, type Firestore } from 'firebase-admin/firestore'
import { z } from 'zod'
import { toTable } from '@/features/ludo/codec'
import { TURN_CHOICES, applyAction, type Actor, type LudoError, type LudoTable } from '@/features/ludo/engine'

export interface LudoMember {
	actor: Actor
	host: string
}

export interface LudoStore {
	member: (nightId: string, uid: string) => Promise<LudoMember | null>
	transact: (nightId: string, update: (table: LudoTable) => LudoTable) => Promise<LudoTable>
}

export interface LudoDeps {
	store: LudoStore
	now: () => number
	dice: () => number
}

export interface LudoReply {
	status: number
	body: { ok: true; seq: number; now: number } | { error: string; seq?: number; now: number }
}

const settingsSchema = z
	.object({
		seats: z.union([z.literal(2), z.literal(3), z.literal(4)]),
		turnSeconds: z.union(TURN_CHOICES.map(t => z.literal(t)) as [z.ZodLiteral<15>, z.ZodLiteral<30>, z.ZodLiteral<60>]),
		threeSixes: z.boolean(),
		captureBonus: z.boolean(),
		homeBonus: z.boolean(),
	})
	.partial()
	.strict()

const actionSchema = z.discriminatedUnion('type', [
	z.object({ type: z.literal('join') }),
	z.object({ type: z.literal('leave') }),
	z.object({ type: z.literal('ready'), ready: z.boolean() }),
	z.object({ type: z.literal('settings'), settings: settingsSchema }),
	z.object({ type: z.literal('start') }),
	z.object({ type: z.literal('roll') }),
	z.object({ type: z.literal('move'), piece: z.number().int().min(0).max(3) }),
	z.object({ type: z.literal('timeout') }),
	z.object({ type: z.literal('rematch') }),
	z.object({ type: z.literal('lobby') }),
])

export const ludoRequestSchema = z.object({
	nightId: z.string().regex(/^[A-Za-z0-9]{1,64}$/),
	seq: z.number().int().min(0),
	action: actionSchema,
})

class Stale extends Error {
	constructor(readonly seq: number) {
		super('stale')
	}
}

class Refused extends Error {
	constructor(readonly reason: LudoError) {
		super(reason)
	}
}

export async function handleLudo(uid: string, raw: unknown, deps: LudoDeps): Promise<LudoReply> {
	const now = deps.now()
	const parsed = ludoRequestSchema.safeParse(raw)
	if (!parsed.success) return { status: 400, body: { error: 'invalid', now } }
	const { nightId, seq, action } = parsed.data

	const member = await deps.store.member(nightId, uid)
	if (!member) return { status: 403, body: { error: 'not-member', now } }

	try {
		const table = await deps.store.transact(nightId, current => {
			if (current.seq !== seq) throw new Stale(current.seq)
			const hosted = { ...current, hostUid: member.host }
			const out = applyAction(hosted, action, member.actor, { now: deps.now(), dice: deps.dice })
			if (!out.ok) throw new Refused(out.error)
			return { ...out.table, hostUid: member.host }
		})
		return { status: 200, body: { ok: true, seq: table.seq, now: deps.now() } }
	} catch (err) {
		if (err instanceof Stale) return { status: 409, body: { error: 'stale', seq: err.seq, now: deps.now() } }
		if (err instanceof Refused) return { status: 422, body: { error: err.reason, now: deps.now() } }
		throw err
	}
}

export const rollDie = () => randomInt(1, 7)

export const adminLudoStore = (db: Firestore): LudoStore => ({
	async member(nightId, uid) {
		const [night, profile] = await Promise.all([db.doc(`nights/${nightId}`).get(), db.doc(`profiles/${uid}`).get()])
		const members = night.get('members')
		const host = night.get('hostUid')
		if (!night.exists || !Array.isArray(members) || !members.includes(uid) || typeof host !== 'string') return null
		const name = profile.get('displayName')
		const photo = profile.get('photoURL')
		return {
			host,
			actor: {
				uid,
				name: typeof name === 'string' && name ? name : 'Player',
				photo: typeof photo === 'string' ? photo : '',
			},
		}
	},
	transact: (nightId, update) =>
		db.runTransaction(async tx => {
			const ref = db.doc(`nights/${nightId}/games/ludo`)
			const snap = await tx.get(ref)
			const next = update(toTable(snap.data()))
			tx.set(ref, { ...next, updatedAt: FieldValue.serverTimestamp() })
			return next
		}),
})
