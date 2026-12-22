'use client'

import { Coffee, Pause, Play, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
	STALE_SECONDS,
	deadlineOf,
	hasVoted,
	startBlockedBy,
	type AfkVote,
	type VoteBlock,
} from '@/features/movie-night/afk'

/** How long a result stays on screen. */
const RESULT_MS = 8000

/** Server time, ticking four times a second while `active`. Zero until the first tick. */
function useServerNow(serverNow: () => number, active: boolean) {
	const [now, setNow] = useState(0)
	useEffect(() => {
		if (!active) return
		const tick = () => setNow(serverNow())
		const first = setTimeout(tick, 0)
		const t = setInterval(tick, 250)
		return () => {
			clearTimeout(first)
			clearInterval(t)
		}
	}, [serverNow, active])
	return now
}

/** A small card in the corner of the player: the open AFK vote, or its result for a few seconds. */
export function AfkVoteCard({
	vote,
	me,
	canControl,
	serverNow,
	onVote,
}: {
	vote: AfkVote | null
	me: string
	canControl: boolean
	serverNow: () => number
	onVote: (pause: boolean) => Promise<void>
}) {
	const now = useServerNow(serverNow, !!vote)
	const [dismissed, setDismissed] = useState<number | null>(null)
	const [sending, setSending] = useState(false)
	if (!vote || !vote.startedAt || !now) return null
	const open = vote.status === 'open'
	const deadline = deadlineOf(vote)
	if (open && now > deadline + STALE_SECONDS * 1000) return null
	if (!open && (!vote.resolvedAt || now > vote.resolvedAt + RESULT_MS || dismissed === vote.resolvedAt)) return null

	const mine = vote.startedBy === me
	const who = mine ? 'You' : vote.startedByName
	const yes = vote.yes.length
	const no = vote.no.length
	const waiting = Math.max(0, vote.eligible.length - yes - no)
	const left = Math.max(0, Math.ceil((deadline - now) / 1000))
	const canVote = open && vote.eligible.includes(me) && !hasVoted(vote, me) && now < deadline

	const send = async (pause: boolean) => {
		setSending(true)
		try {
			await onVote(pause)
		} finally {
			setSending(false)
		}
	}

	return (
		<div
			className="absolute top-3 right-3 z-10 w-72 max-w-[calc(100%-1.5rem)] rounded-lg border bg-popover/95 p-3 text-popover-foreground shadow-xl backdrop-blur"
			role="status"
			aria-live="polite"
		>
			{open ? (
				<>
					<div className="flex items-center justify-between gap-2">
						<p className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold">
							<Coffee className="size-4 shrink-0 text-bulb" aria-hidden />
							{who} {mine ? 'are' : 'is'} going AFK
						</p>
						<span className="text-sm font-semibold tabular-nums" aria-label={`${left} seconds left`}>
							{left}s
						</span>
					</div>
					<p className="text-xs text-muted-foreground">
						{mine ? 'Asking the room to pause.' : 'Pause the film for them?'}
					</p>
					<Progress value={(left / vote.seconds) * 100} className="mt-2 h-1" aria-hidden />
					{canVote ? (
						<div className="mt-3 grid grid-cols-2 gap-2">
							<Button size="sm" onClick={() => send(true)} disabled={sending}>
								{sending ? <Spinner /> : <Pause className="fill-current" />} Pause
							</Button>
							<Button size="sm" variant="outline" onClick={() => send(false)} disabled={sending}>
								<Play className="fill-current" /> Keep going
							</Button>
						</div>
					) : (
						<p className="mt-2 text-xs">
							{vote.yes.includes(me)
								? 'You voted to pause.'
								: vote.no.includes(me)
									? 'You voted to keep going.'
									: 'You joined after this vote started.'}
						</p>
					)}
					<p className="mt-2 text-xs text-muted-foreground">
						{yes} to pause, {no} to keep going{waiting ? `, ${waiting} still to vote` : ''}
					</p>
				</>
			) : (
				<div className="flex items-start justify-between gap-2">
					<div className="min-w-0">
						<p className="text-sm font-semibold">
							{vote.result === 'pause' ? `Paused for ${mine ? 'you' : vote.startedByName}` : 'Still playing'}
						</p>
						<p className="text-xs text-muted-foreground">
							{vote.result === 'pause'
								? `Vote passed ${yes} to ${no}. ${canControl ? 'Press play' : 'The host resumes'} when ${mine ? 'you’re' : 'they’re'} back.`
								: `Vote didn’t pass, ${yes} to ${no}.`}
						</p>
					</div>
					<Button size="icon-xs" variant="ghost" onClick={() => setDismissed(vote.resolvedAt)} aria-label="Dismiss">
						<X />
					</Button>
				</div>
			)}
		</div>
	)
}

const BLOCK_REASON: Record<Exclude<VoteBlock, null>, string> = {
	'nothing-playing': 'Nothing is showing yet.',
	paused: 'The film is already paused.',
	open: 'A vote is already running.',
	cooldown: 'Give it a few seconds after the last vote.',
}

/** "I'm going AFK": asks everyone in the room whether to pause. */
export function AfkButton({
	vote,
	hasSource,
	playing,
	serverNow,
	onStart,
}: {
	vote: AfkVote | null
	hasSource: boolean
	playing: boolean
	serverNow: () => number
	onStart: () => Promise<void>
}) {
	const [starting, setStarting] = useState(false)
	// Ticks so the button comes back by itself when a vote or its cooldown runs out.
	const now = useServerNow(serverNow, true)
	const blockedBy = now ? startBlockedBy(vote, now, hasSource, playing) : 'nothing-playing'
	const button = (
		<Button
			size="sm"
			variant="outline"
			disabled={!!blockedBy || starting}
			onClick={async () => {
				setStarting(true)
				try {
					await onStart()
				} finally {
					setStarting(false)
				}
			}}
		>
			{starting ? <Spinner /> : <Coffee />} I’m going AFK
		</Button>
	)
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				{/* A disabled button doesn't fire hover events, so the tooltip sits on a wrapper. */}
				<span tabIndex={blockedBy ? 0 : -1}>{button}</span>
			</TooltipTrigger>
			<TooltipContent>
				{blockedBy ? BLOCK_REASON[blockedBy] : 'Ask everyone in the room whether to pause'}
			</TooltipContent>
		</Tooltip>
	)
}
