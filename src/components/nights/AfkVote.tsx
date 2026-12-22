import { AfkVote, STALE_SECONDS, VoteBlock, deadlineOf, hasVoted, startBlockedBy } from '@/features/nights/afk'
import { ActionIcon, Button, Group, Progress, Text, Tooltip } from '@mantine/core'
import React, { useEffect, useState } from 'react'
import { BsCupHot, BsPauseFill, BsPlayFill, BsX } from 'react-icons/bs'

/** How long a result stays on screen. */
const RESULT_MS = 8000

const useNow = (serverNow: () => number, active: boolean) => {
	const [now, setNow] = useState(serverNow)
	useEffect(() => {
		if (!active) return
		const t = setInterval(() => setNow(serverNow()), 250)
		return () => clearInterval(t)
	}, [serverNow, active])
	return now
}

const shell: React.CSSProperties = {
	background: 'rgba(21,22,26,0.94)',
	border: '1px solid var(--rr-line)',
	backdropFilter: 'blur(6px)',
}

/** A small card in the corner of the player: the open AFK vote, or its result for a few seconds. */
export const AfkVoteCard = ({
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
}) => {
	const now = useNow(serverNow, !!vote)
	const [dismissed, setDismissed] = useState<number | null>(null)
	const [sending, setSending] = useState(false)
	if (!vote || !vote.startedAt) return null

	const open = vote.status === 'open'
	const deadline = deadlineOf(vote)
	if (open && now > deadline + STALE_SECONDS * 1000) return null
	if (!open && (!vote.resolvedAt || now > vote.resolvedAt + RESULT_MS || dismissed === vote.resolvedAt)) return null

	const who = vote.startedBy === me ? 'You' : vote.startedByName
	const yes = vote.yes.length
	const no = vote.no.length
	const waiting = Math.max(0, vote.eligible.length - yes - no)
	const left = Math.max(0, Math.ceil((deadline - now) / 1000))
	const canVote = open && vote.eligible.includes(me) && !hasVoted(vote, me) && now < deadline

	const send = async (pause: boolean) => {
		setSending(true)
		try {
			await onVote(pause)
		} catch (err) {
			console.error(err)
		} finally {
			setSending(false)
		}
	}

	return (
		<div className="absolute top-3 right-3 z-10 w-[270px] max-w-[calc(100%-1.5rem)] rounded-md p-3" style={shell} role="status" aria-live="polite">
			{open ? (
				<>
					<Group position="apart" noWrap spacing="xs">
						<Text size="sm" fw={700} lineClamp={1}>
							{who} {vote.startedBy === me ? 'are' : 'is'} going AFK
						</Text>
						<Text size="sm" fw={700} className="tabular-nums" aria-label={`${left} seconds left`}>
							{left}s
						</Text>
					</Group>
					<Text size="xs" color="dimmed">
						{vote.startedBy === me ? 'Asking the room to pause.' : 'Pause the movie for them?'}
					</Text>
					<Progress value={(left / vote.seconds) * 100} size={3} mt={8} color="gray" aria-hidden />
					{canVote ? (
						<Group spacing={6} mt={10} grow>
							<Button size="xs" leftIcon={<BsPauseFill />} onClick={() => send(true)} loading={sending}>
								Yes, pause
							</Button>
							<Button size="xs" variant="default" leftIcon={<BsPlayFill />} onClick={() => send(false)} disabled={sending}>
								No, keep going
							</Button>
						</Group>
					) : (
						<Text size="xs" mt={8}>
							{vote.yes.includes(me) ? 'You voted to pause.' : vote.no.includes(me) ? 'You voted to keep going.' : 'You joined after this vote started.'}
						</Text>
					)}
					<Text size="xs" color="dimmed" mt={6}>
						{yes} pause · {no} keep going{waiting ? ` · ${waiting} waiting` : ''}
					</Text>
				</>
			) : (
				<Group position="apart" noWrap align="flex-start" spacing="xs">
					<div className="min-w-0">
						<Text size="sm" fw={700}>
							{vote.result === 'pause' ? `Paused for ${vote.startedBy === me ? 'you' : vote.startedByName}` : 'Still playing'}
						</Text>
						<Text size="xs" color="dimmed">
							{vote.result === 'pause'
								? `Vote passed ${yes}–${no}. ${canControl ? 'Press play' : 'The host resumes'} when ${vote.startedBy === me ? 'you’re' : 'they’re'} back.`
								: `Vote didn’t pass ${yes}–${no}.`}
						</Text>
					</div>
					<ActionIcon size="sm" variant="subtle" onClick={() => setDismissed(vote.resolvedAt)} aria-label="Dismiss">
						<BsX />
					</ActionIcon>
				</Group>
			)}
		</div>
	)
}

const BLOCK_REASON: Record<Exclude<VoteBlock, null>, string> = {
	'nothing-playing': 'Nothing is showing yet.',
	paused: 'The movie is already paused.',
	open: 'A vote is already running.',
	cooldown: 'Give it a few seconds after the last vote.',
}

/** "I'm going AFK": asks everyone in the room whether to pause. */
export const AfkButton = ({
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
}) => {
	const [starting, setStarting] = useState(false)
	// Ticks so the button comes back by itself when a vote or its cooldown runs out.
	const now = useNow(serverNow, true)
	const blockedBy = startBlockedBy(vote, now, hasSource, playing)
	const start = async () => {
		setStarting(true)
		try {
			await onStart()
		} finally {
			setStarting(false)
		}
	}
	const button = (
		<Button size="xs" variant="default" leftIcon={<BsCupHot size={14} />} onClick={start} loading={starting} disabled={!!blockedBy}>
			I’m going AFK
		</Button>
	)
	return blockedBy ? (
		<Tooltip label={BLOCK_REASON[blockedBy]} withArrow>
			{/* A disabled button doesn't fire hover events, so the tooltip sits on a wrapper. */}
			<span>{button}</span>
		</Tooltip>
	) : (
		<Tooltip label="Ask everyone in the room whether to pause" withArrow>
			{button}
		</Tooltip>
	)
}
