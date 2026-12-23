import 'server-only'
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore'
import { z } from 'zod'
import {
	castVote,
	isLive,
	nextStep,
	strings,
	toElection,
	type HostElection,
	type Presence,
	type SessionView,
	type VoteError,
} from '@/features/movie-night/host-election'

export const hostRequestSchema = z.object({
	nightId: z.string().regex(/^[A-Za-z0-9]{1,64}$/),
	action: z.discriminatedUnion('type', [
		z.object({ type: z.literal('check') }),
		z.object({ type: z.literal('vote'), candidate: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/) }),
	]),
})

export interface HostPlan {
	election?: HostElection
	newHost?: { uid: string; name: string }
}

export interface HostReplyBody {
	ok: true
	hostUid: string
	live: boolean
	election: HostElection | null
	now: number
}

export interface HostStore {
	transact: (
		nightId: string,
		now: number,
		decide: (view: SessionView | null) => { plan: HostPlan | null; reply: HostReplyBody },
	) => Promise<HostReplyBody>
}

export interface HostReply {
	status: number
	body: HostReplyBody | { error: string; now: number }
}

class NotMember extends Error {}

class Refused extends Error {
	constructor(readonly reason: VoteError) {
		super(reason)
	}
}

export async function handleHost(
	uid: string,
	raw: unknown,
	deps: { store: HostStore; now: () => number },
): Promise<HostReply> {
	const parsed = hostRequestSchema.safeParse(raw)
	if (!parsed.success) return { status: 400, body: { error: 'invalid', now: deps.now() } }
	const { nightId, action } = parsed.data
	const now = deps.now()

	try {
		const body = await deps.store.transact(nightId, now, view => {
			if (!view || !view.members.includes(uid)) throw new NotMember()
			let election = view.election
			if (action.type === 'vote') {
				const voted = castVote(election, uid, action.candidate, view.now)
				if (!voted.ok) throw new Refused(voted.error)
				election = voted.election
			}
			const step = nextStep({ ...view, election })
			let plan: HostPlan | null = action.type === 'vote' ? { election: election! } : null
			if (step.kind === 'open') plan = { election: step.election }
			if (step.kind === 'close') {
				const winner = step.newHost
				plan = {
					election: step.election,
					newHost: winner ? { uid: winner, name: (step.election.names[winner] || 'Member').slice(0, 50) } : undefined,
				}
			}
			return {
				plan,
				reply: {
					ok: true,
					hostUid: plan?.newHost?.uid ?? view.hostUid,
					live: view.live,
					election: plan?.election ?? election,
					now: view.now,
				},
			}
		})
		return { status: 200, body }
	} catch (err) {
		if (err instanceof NotMember) return { status: 403, body: { error: 'not-member', now: deps.now() } }
		if (err instanceof Refused) return { status: 422, body: { error: err.reason, now: deps.now() } }
		throw err
	}
}

const millis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : 0)

export const adminHostStore = (db: Firestore): HostStore => ({
	transact: (nightId, now, decide) =>
		db.runTransaction(async tx => {
			const nightRef = db.doc(`nights/${nightId}`)
			const electionRef = db.doc(`nights/${nightId}/host/election`)
			const ludoRef = db.doc(`nights/${nightId}/games/ludo`)
			const [night, presence, live, ludo, current] = await Promise.all([
				tx.get(nightRef),
				tx.get(db.collection(`nights/${nightId}/presence`)),
				tx.get(db.doc(`nights/${nightId}/live/state`)),
				tx.get(ludoRef),
				tx.get(electionRef),
			])
			const members = night.get('members')
			const hostUid = night.get('hostUid')
			if (!night.exists || !Array.isArray(members) || typeof hostUid !== 'string') return decide(null).reply
			const code = night.get('inviteCode')
			const invite = typeof code === 'string' && code ? await tx.get(db.doc(`nightInvites/${code}`)) : null

			const seen: Record<string, Presence> = {}
			for (const doc of presence.docs) {
				const at = millis(doc.get('at'))
				if (at) seen[doc.id] = { at, name: String(doc.get('name') ?? ''), photo: String(doc.get('photo') ?? '') }
			}
			const liveData = live.data()
			const view: SessionView = {
				hostUid,
				hostName: String(night.get('hostName') ?? 'The host'),
				members: strings(members),
				presence: seen,
				live: isLive(
					{
						screening: liveData
							? {
									hasSource: !!liveData.source,
									updatedAt: Math.max(millis(liveData.updatedAt), millis(liveData.startsAt)),
								}
							: null,
						ludo: ludo.exists
							? { playing: ludo.get('status') === 'playing', updatedAt: millis(ludo.get('updatedAt')) }
							: null,
					},
					now,
				),
				election: toElection(current.data()),
				now,
			}

			const { plan, reply } = decide(view)
			if (plan?.election) tx.set(electionRef, plan.election)
			if (plan?.newHost) {
				const { uid, name } = plan.newHost
				tx.update(nightRef, { hostUid: uid, hostName: name, updatedAt: FieldValue.serverTimestamp() })
				if (invite?.exists) tx.update(invite.ref, { hostUid: uid, hostName: name })
				if (ludo.exists) tx.update(ludoRef, { hostUid: uid })
			}
			return reply
		}),
})
