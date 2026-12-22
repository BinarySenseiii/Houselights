/**
 * "I'm going AFK": anyone in the screening room can ask to pause, and the people in the room vote.
 *
 * Rules (the same checks run in firestore.rules, so every participant gets the same answer):
 * - A vote lasts VOTE_SECONDS. The person going AFK counts as a Yes.
 * - Only people in the room when the vote starts can vote, once each. Late arrivals watch the result.
 * - People who don't answer are left out: the movie pauses if more people voted Yes than No.
 *   A tie keeps it playing.
 * - The vote ends early as soon as the answer can't change, for example once everyone has voted.
 * - One vote at a time, and a new one can start RESTART_SECONDS after the last result.
 */

export const VOTE_SECONDS = 30
export const RESTART_SECONDS = 10
/** An unresolved vote older than this (everyone left mid-vote) no longer blocks a new one. */
export const STALE_SECONDS = 30

export type AfkResult = 'pause' | 'continue'

export interface AfkVote {
	startedBy: string
	startedByName: string
	/** Server-time milliseconds. */
	startedAt: number
	seconds: number
	/** Who was in the room when the vote started, and so may vote. */
	eligible: string[]
	yes: string[]
	no: string[]
	status: 'open' | 'done'
	result: AfkResult | null
	resolvedAt: number | null
}

export const deadlineOf = (vote: Pick<AfkVote, 'startedAt' | 'seconds'>) => vote.startedAt + vote.seconds * 1000

/** The outcome if it's settled at `now`, or null while it could still go either way. */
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

/** Why a new AFK vote can't start right now, if it can't. */
export const startBlockedBy = (vote: AfkVote | null, now: number, hasSource: boolean, playing: boolean): VoteBlock => {
	if (!hasSource) return 'nothing-playing'
	if (vote?.status === 'open' && now <= deadlineOf(vote) + STALE_SECONDS * 1000) return 'open'
	if (vote?.status === 'done' && vote.resolvedAt && now < vote.resolvedAt + RESTART_SECONDS * 1000) return 'cooldown'
	if (!playing) return 'paused'
	return null
}

export const hasVoted = (vote: Pick<AfkVote, 'yes' | 'no'>, uid: string) =>
	vote.yes.includes(uid) || vote.no.includes(uid)
