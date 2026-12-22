export const VOTE_SECONDS = 30
export const RESTART_SECONDS = 10
export const STALE_SECONDS = 30

export type AfkResult = 'pause' | 'continue'

export interface AfkVote {
	startedBy: string
	startedByName: string
	startedAt: number
	seconds: number
	eligible: string[]
	yes: string[]
	no: string[]
	status: 'open' | 'done'
	result: AfkResult | null
	resolvedAt: number | null
}

export const deadlineOf = (vote: Pick<AfkVote, 'startedAt' | 'seconds'>) => vote.startedAt + vote.seconds * 1000

export const decide = (
	vote: Pick<AfkVote, 'eligible' | 'yes' | 'no' | 'startedAt' | 'seconds'>,
	now: number,
): AfkResult | null => {
	const yes = vote.yes.length
	const no = vote.no.length
	const waiting = Math.max(0, vote.eligible.length - yes - no)
	if (now >= deadlineOf(vote)) return yes > no ? 'pause' : 'continue'
	if (yes > no + waiting) return 'pause'
	if (yes + waiting <= no) return 'continue'
	return null
}

export type VoteBlock = 'nothing-playing' | 'paused' | 'open' | 'cooldown' | null

export const startBlockedBy = (vote: AfkVote | null, now: number, hasSource: boolean, playing: boolean): VoteBlock => {
	if (!hasSource) return 'nothing-playing'
	if (vote?.status === 'open' && now <= deadlineOf(vote) + STALE_SECONDS * 1000) return 'open'
	if (vote?.status === 'done' && vote.resolvedAt && now < vote.resolvedAt + RESTART_SECONDS * 1000) return 'cooldown'
	if (!playing) return 'paused'
	return null
}

export const hasVoted = (vote: Pick<AfkVote, 'yes' | 'no'>, uid: string) =>
	vote.yes.includes(uid) || vote.no.includes(uid)
