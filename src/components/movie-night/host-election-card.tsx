'use client'

import { Crown, Vote } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { UserAvatar } from '@/components/user/user-avatar'
import { useNow } from '@/hooks/use-now'
import { VOTE_MS, tally, type HostElection, type Presence } from '@/features/movie-night/host-election'
import { type VoteResult } from '@/features/movie-night/use-host-session'
import { cn } from '@/lib/utils'

const VOTE_ERRORS: Record<string, string> = {
	closed: 'Voting has just closed.',
	'already-voted': 'You’ve already voted.',
	'not-voter': 'You joined after this vote started, so you can’t vote in it.',
	'not-candidate': 'That person can’t be picked any more.',
	'no-election': 'There’s no vote running now.',
	'slow-down': 'One moment, then try again.',
}

function Countdown({ left, fraction }: { left: number; fraction: number }) {
	const size = 52
	const r = size / 2 - 3
	const length = 2 * Math.PI * r
	const urgent = left <= 5
	return (
		<div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
			<svg className="absolute inset-0 -rotate-90" viewBox={`0 0 ${size} ${size}`} aria-hidden>
				<circle
					cx={size / 2}
					cy={size / 2}
					r={r}
					fill="none"
					stroke="currentColor"
					strokeOpacity={0.12}
					strokeWidth={4}
				/>
				<circle
					cx={size / 2}
					cy={size / 2}
					r={r}
					fill="none"
					stroke={urgent ? 'var(--scribble)' : 'var(--bulb)'}
					strokeWidth={4}
					strokeLinecap="round"
					strokeDasharray={length}
					strokeDashoffset={length * (1 - Math.max(0, Math.min(1, fraction)))}
					className="transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none"
				/>
			</svg>
			<span className="font-display text-xl leading-none tabular-nums">{left}</span>
			<span className="sr-only">seconds left</span>
		</div>
	)
}

export function HostElectionCard({
	election,
	presence,
	me,
	serverNow,
	onVote,
}: {
	election: HostElection
	presence: Record<string, Presence>
	me: string | null
	serverNow: () => number
	onVote: (candidate: string) => Promise<VoteResult>
}) {
	useNow(250)
	const [sending, setSending] = useState<string | null>(null)
	const remaining = Math.max(0, election.endsAt - serverNow())
	const left = Math.ceil(remaining / 1000)
	const counts = tally(election)
	const myVote = me ? election.votes[me] : undefined
	const voter = !!me && election.candidates.includes(me)
	const canVote = voter && !myVote && remaining > 0 && !sending
	const nameOf = (uid: string) => (uid === me ? 'You' : election.names[uid] || presence[uid]?.name || 'Member')

	const vote = async (uid: string) => {
		setSending(uid)
		const result = await onVote(uid)
		setSending(null)
		if (!result.ok) toast.error(VOTE_ERRORS[result.error] ?? 'Your vote didn’t go through. Try again.')
	}

	const status =
		remaining === 0
			? 'Counting the votes…'
			: myVote
				? `You voted for ${myVote === me ? 'yourself' : nameOf(myVote)}. Waiting for the others.`
				: voter
					? 'One vote each. Most votes wins; a tie goes to whoever joined the night first.'
					: 'You arrived after this vote started, so you can watch but not vote.'

	return (
		<section
			aria-labelledby="host-vote-title"
			className="fixed inset-x-3 bottom-3 z-[90] rounded-2xl border bg-card/95 p-4 text-card-foreground shadow-[0_24px_70px_-20px_rgb(0_0_0/0.7)] backdrop-blur-md sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[23rem]"
		>
			<div className="flex items-start gap-3">
				<Countdown left={left} fraction={remaining / VOTE_MS} />
				<div className="min-w-0">
					<h2 id="host-vote-title" className="font-display text-2xl leading-none">
						Pick the next host
					</h2>
					<p className="mt-1.5 text-sm text-muted-foreground">
						{election.formerHostName} lost connection. If they’re back before the timer runs out, they stay host.
					</p>
				</div>
			</div>
			<ul className="mt-3 space-y-1.5">
				{election.candidates.map(uid => {
					const votes = counts[uid] ?? 0
					const chosen = myVote === uid
					return (
						<li
							key={uid}
							className={cn(
								'flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors',
								chosen ? 'border-bulb/60 bg-bulb/10' : 'border-border/70',
							)}
						>
							<UserAvatar name={election.names[uid] || 'Member'} photo={presence[uid]?.photo} size="sm" />
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm font-semibold">{nameOf(uid)}</p>
								<div className="mt-1 flex items-center gap-2">
									<div className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
										<div
											className="h-full rounded-full bg-bulb transition-all duration-500"
											style={{ width: `${(votes / Math.max(1, election.candidates.length)) * 100}%` }}
										/>
									</div>
									<span className="text-xs text-muted-foreground tabular-nums">
										{votes} {votes === 1 ? 'vote' : 'votes'}
									</span>
								</div>
							</div>
							{chosen ? (
								<Badge variant="outline" className="shrink-0 gap-1 border-bulb/50 text-bulb">
									<Crown className="size-3" /> Your vote
								</Badge>
							) : (
								canVote && (
									<Button
										size="sm"
										variant="secondary"
										className="shrink-0"
										onClick={() => vote(uid)}
										aria-label={`Vote for ${nameOf(uid) === 'You' ? 'yourself' : nameOf(uid)}`}
									>
										<Vote /> Vote
									</Button>
								)
							)}
							{sending === uid && <Spinner className="size-4 shrink-0" />}
						</li>
					)
				})}
			</ul>
			<p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
				{status}
			</p>
		</section>
	)
}
