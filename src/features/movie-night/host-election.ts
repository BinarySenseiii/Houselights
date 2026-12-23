export const HEARTBEAT_MS = 10_000
export const OFFLINE_AFTER_MS = 30_000
export const VOTE_MS = 30_000
export const SCREENING_LIVE_MS = 6 * 60 * 60_000
export const LUDO_LIVE_MS = 10 * 60_000

export type ElectionStatus = 'open' | 'done' | 'cancelled'
export type ElectionOutcome = 'vote' | 'only-one' | 'host-back' | 'host-changed' | 'nobody'

export interface HostElection {
	round: number
	status: ElectionStatus
	formerHost: string
	formerHostName: string
	startedAt: number
	endsAt: number
	candidates: string[]
	names: Record<string, string>
	votes: Record<string, string>
	winner: string | null
	outcome: ElectionOutcome | null
	resolvedAt: number | null
}

export interface Presence {
	at: number
	name: string
	photo: string
}

export interface SessionView {
	hostUid: string
	hostName: string
	members: string[]
	presence: Record<string, Presence>
	live: boolean
	election: HostElection | null
	now: number
}

export type Step =
	| { kind: 'none' }
	| { kind: 'open'; election: HostElection }
	| { kind: 'close'; election: HostElection; newHost: string | null }

export type VoteError = 'no-election' | 'closed' | 'not-voter' | 'not-candidate' | 'already-voted'

export const isOnline = (presence: Record<string, Presence>, uid: string, now: number) => {
	const seen = presence[uid]
	return !!seen && now - seen.at <= OFFLINE_AFTER_MS
}

export const isLive = (
	session: {
		screening: { hasSource: boolean; updatedAt: number } | null
		ludo: { playing: boolean; updatedAt: number } | null
	},
	now: number,
) =>
	(!!session.screening?.hasSource && now - session.screening.updatedAt <= SCREENING_LIVE_MS) ||
	(!!session.ludo?.playing && now - session.ludo.updatedAt <= LUDO_LIVE_MS)

export const tally = (election: Pick<HostElection, 'candidates' | 'votes'>) => {
	const counts: Record<string, number> = Object.fromEntries(election.candidates.map(c => [c, 0]))
	for (const choice of Object.values(election.votes)) if (choice in counts) counts[choice] += 1
	return counts
}

export const pickWinner = (
	election: Pick<HostElection, 'candidates' | 'votes'>,
	eligible: string[],
	members: string[],
): string | null => {
	const counts = tally(election)
	const joinedAt = (uid: string) => {
		const i = members.indexOf(uid)
		return i === -1 ? Number.MAX_SAFE_INTEGER : i
	}
	const ranked = election.candidates
		.filter(uid => eligible.includes(uid))
		.sort((a, b) => counts[b] - counts[a] || joinedAt(a) - joinedAt(b) || (a < b ? -1 : a > b ? 1 : 0))
	return ranked[0] ?? null
}

const close = (
	election: HostElection,
	status: Exclude<ElectionStatus, 'open'>,
	outcome: ElectionOutcome,
	winner: string | null,
	now: number,
): Step => ({
	kind: 'close',
	election: { ...election, status, outcome, winner, resolvedAt: now },
	newHost: status === 'done' ? winner : null,
})

export function nextStep(view: SessionView): Step {
	const { now, presence, election } = view
	const online = (uid: string) => isOnline(presence, uid, now)

	if (election?.status === 'open') {
		if (view.hostUid !== election.formerHost) return close(election, 'cancelled', 'host-changed', null, now)
		if (online(election.formerHost)) return close(election, 'cancelled', 'host-back', null, now)
		const stillHere = election.candidates.filter(online)
		const everyoneVoted = stillHere.length > 0 && stillHere.every(uid => uid in election.votes)
		if (now < election.endsAt && !everyoneVoted && stillHere.length > 1) return { kind: 'none' }
		const winner = pickWinner(election, stillHere, view.members)
		return winner ? close(election, 'done', 'vote', winner, now) : close(election, 'cancelled', 'nobody', null, now)
	}

	if (!view.live || online(view.hostUid)) return { kind: 'none' }
	const candidates = view.members.filter(uid => uid !== view.hostUid && online(uid))
	if (candidates.length === 0) return { kind: 'none' }

	const fresh: HostElection = {
		round: (election?.round ?? 0) + 1,
		status: 'open',
		formerHost: view.hostUid,
		formerHostName: view.hostName,
		startedAt: now,
		endsAt: now + VOTE_MS,
		candidates,
		names: Object.fromEntries(candidates.map(uid => [uid, presence[uid]?.name || 'Member'])),
		votes: {},
		winner: null,
		outcome: null,
		resolvedAt: null,
	}
	if (candidates.length === 1) return close(fresh, 'done', 'only-one', candidates[0], now)
	return { kind: 'open', election: fresh }
}

export const castVote = (
	election: HostElection | null,
	voter: string,
	candidate: string,
	now: number,
): { ok: true; election: HostElection } | { ok: false; error: VoteError } => {
	if (!election) return { ok: false, error: 'no-election' }
	if (election.status !== 'open' || now >= election.endsAt) return { ok: false, error: 'closed' }
	if (!election.candidates.includes(voter)) return { ok: false, error: 'not-voter' }
	if (!election.candidates.includes(candidate)) return { ok: false, error: 'not-candidate' }
	if (voter in election.votes) return { ok: false, error: 'already-voted' }
	return { ok: true, election: { ...election, votes: { ...election.votes, [voter]: candidate } } }
}

const STATUSES: ElectionStatus[] = ['open', 'done', 'cancelled']
const OUTCOMES: ElectionOutcome[] = ['vote', 'only-one', 'host-back', 'host-changed', 'nobody']

export const strings = (value: unknown) =>
	Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
const record = (value: unknown) =>
	value && typeof value === 'object'
		? Object.fromEntries(
				Object.entries(value as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'),
			)
		: {}

export const toElection = (data: Record<string, unknown> | undefined): HostElection | null => {
	if (!data || !STATUSES.includes(data.status as ElectionStatus)) return null
	return {
		round: Number(data.round ?? 0),
		status: data.status as ElectionStatus,
		formerHost: String(data.formerHost ?? ''),
		formerHostName: String(data.formerHostName ?? 'The host'),
		startedAt: Number(data.startedAt ?? 0),
		endsAt: Number(data.endsAt ?? 0),
		candidates: strings(data.candidates),
		names: record(data.names),
		votes: record(data.votes),
		winner: typeof data.winner === 'string' ? data.winner : null,
		outcome: OUTCOMES.includes(data.outcome as ElectionOutcome) ? (data.outcome as ElectionOutcome) : null,
		resolvedAt: typeof data.resolvedAt === 'number' ? data.resolvedAt : null,
	}
}
