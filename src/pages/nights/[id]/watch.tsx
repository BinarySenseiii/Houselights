import { AfkButton, AfkVoteCard } from '@/components/nights/AfkVote'
import NightChat from '@/components/nights/NightChat'
import { PlayerHandle, VideoFilePlayer, YouTubePlayer } from '@/components/nights/players'
import SourcePicker from '@/components/nights/SourcePicker'
import Meta from '@/components/Seo'
import { EmptyState, SignInPrompt } from '@/components/ui'
import { useAlerts } from '@/features/alerts/AlertsProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { nightHref } from '@/features/nights/firestore'
import { useNight, useNightParts } from '@/features/nights/hooks'
import { deadlineOf, hasVoted } from '@/features/nights/afk'
import { useLiveControls, useLiveState, useServerOffset, useViewers } from '@/features/nights/live'
import { useAfkVote } from '@/features/nights/useAfk'
import { DRIFT_LIMIT, PlaybackState, WatchSource, expectedPosition, formatClock, needsSeek } from '@/features/nights/watch'
import { initialsOf } from '@/features/profile/types'
import PageShell from '@/layout/PageShell'
import { Alert, Anchor, AspectRatio, Avatar, Button, Group, Paper, Stack, Switch, Text, Title, Tooltip } from '@mantine/core'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCalendar2Event, BsPauseFill, BsPlayFill, BsStopFill } from 'react-icons/bs'

const card = { background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }

/**
 * Keeps a player where the shared state says it should be: playing or paused, and within a second and a
 * half of the shared position. Runs on every change and every two seconds. Reports when the browser blocks
 * playback until the viewer clicks.
 */
// Video files seek almost instantly, so they can be held closer to the host than YouTube, whose seeks rebuffer.
const PLAYING_LIMIT = { url: 0.8, youtube: DRIFT_LIMIT, external: DRIFT_LIMIT } as const
// A paused picture should be the host's exact frame.
const PAUSED_LIMIT = 0.25

const useFollow = (player: React.RefObject<PlayerHandle>, state: PlaybackState, serverNow: () => number, active: boolean) => {
	const [blocked, setBlocked] = useState(false)
	const apply = useCallback(async () => {
		const p = player.current
		if (!p || !active) return
		const target = expectedPosition(state, serverNow())
		if (state.playing) {
			if (needsSeek(p.getTime(), target, PLAYING_LIMIT[state.source?.kind ?? 'youtube'])) p.seek(target)
			if (p.isPaused()) setBlocked(!(await p.play()))
			else setBlocked(false)
		} else {
			if (!p.isPaused()) p.pause()
			if (needsSeek(p.getTime(), target, PAUSED_LIMIT)) p.seek(target)
		}
	}, [player, state, serverNow, active])

	useEffect(() => {
		apply()
		const t = setInterval(apply, 2000)
		return () => clearInterval(t)
	}, [apply])

	return { blocked, retry: apply }
}

const Countdown = ({ startsAt, serverNow }: { startsAt: number; serverNow: () => number }) => {
	const [, tick] = useState(0)
	useEffect(() => {
		const t = setInterval(() => tick(n => n + 1), 200)
		return () => clearInterval(t)
	}, [])
	const left = Math.ceil((startsAt - serverNow()) / 1000)
	if (left <= 0) return null
	return (
		<div className="rr-display text-center" style={{ fontSize: 96, fontWeight: 800, lineHeight: 1 }} aria-live="assertive">
			{left}
		</div>
	)
}

/** "Start together": a shared clock for a movie each person plays on their own streaming service. */
const TogetherPanel = ({ source, state, serverNow, canControl, isHost, onPlay, onPause, onRestart }: {
	source: WatchSource
	state: PlaybackState
	serverNow: () => number
	canControl: boolean
	isHost: boolean
	onPlay: () => void
	onPause: () => void
	onRestart: () => void
}) => {
	const [, tick] = useState(0)
	useEffect(() => {
		const t = setInterval(() => tick(n => n + 1), 500)
		return () => clearInterval(t)
	}, [])
	const now = serverNow()
	const counting = !!state.startsAt && state.startsAt > now
	const started = state.updatedAt > 0 && (state.playing || state.position > 0) && !counting
	const at = expectedPosition(state, now)

	return (
		<div className="h-full w-full flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: 'var(--rr-page)' }}>
			{source.poster && (
				// eslint-disable-next-line @next/next/no-img-element
				<img src={source.poster} alt="" className="h-28 rounded-md hidden sm:block" />
			)}
			<Title order={2}>{source.title}</Title>
			{counting && state.startsAt ? (
				<>
					<Text color="dimmed">Get it ready on your streaming service. Press play at zero.</Text>
					<Countdown startsAt={state.startsAt} serverNow={serverNow} />
				</>
			) : started ? (
				<>
					<div className="rr-display" style={{ fontSize: 56, fontWeight: 800, lineHeight: 1 }} aria-live="polite">
						{formatClock(at)}
					</div>
					<Text fw={600}>{state.playing ? 'Playing. Keep your player at this time.' : `Paused at ${formatClock(at)}. Pause yours.`}</Text>
				</>
			) : (
				<Text color="dimmed">{isHost ? 'When everyone has it open, start the countdown.' : 'Open it on your streaming service. The host will start a countdown.'}</Text>
			)}
			{canControl && (
				<Group>
					{isHost && !started && !counting && <Button onClick={onRestart}>Start the 10-second countdown</Button>}
					{started && state.playing && (
						<Button variant="default" leftIcon={<BsPauseFill />} onClick={onPause}>
							Pause for everyone
						</Button>
					)}
					{started && !state.playing && (
						<Button leftIcon={<BsPlayFill />} onClick={onPlay}>
							Resume for everyone
						</Button>
					)}
					{isHost && started && (
						<Button variant="subtle" color="gray" onClick={onRestart}>
							Restart the countdown
						</Button>
					)}
				</Group>
			)}
		</div>
	)
}

export default function ScreeningRoom() {
	const router = useRouter()
	const id = typeof router.query.id === 'string' ? router.query.id : undefined
	const { user, loading: authLoading } = useAuth()
	const nightState = useNight(user ? id : undefined)
	const night = nightState.status === 'ready' ? nightState.night : null
	const isMember = !!night && !!user && night.members.includes(user.uid)
	const isHost = !!night && night.hostUid === user?.uid

	const offset = useServerOffset(id, isMember)
	const offsetRef = useRef(offset)
	offsetRef.current = offset
	const serverNow = useCallback(() => Date.now() + offsetRef.current, [])

	const { state, ready } = useLiveState(id, isMember)
	const viewers = useViewers(id, isMember)
	const parts = useNightParts(id, isMember)
	const controls = useLiveControls(id, serverNow)
	const canControl = isHost || state.everyoneControls
	const [choosing, setChoosing] = useState(false)
	const [playerError, setPlayerError] = useState<string | null>(null)

	const afk = useAfkVote(id, isMember, serverNow)
	const { alert } = useAlerts()
	const afkVote = afk.vote
	// A vote someone else started that you can answer: chime here, or a desktop notification if this tab is behind.
	useEffect(() => {
		if (!afkVote || !user || !id || afkVote.status !== 'open' || afkVote.startedBy === user.uid) return
		if (!afkVote.eligible.includes(user.uid) || hasVoted(afkVote, user.uid) || serverNow() > deadlineOf(afkVote)) return
		alert({
			id: `afk:${id}:${afkVote.startedBy}:${afkVote.startedAt}`,
			kind: 'afk',
			title: `${afkVote.startedByName} is going AFK`,
			body: 'Vote now: pause the movie for them?',
			href: `/nights/${id}/watch`,
		})
	}, [afkVote, user, id, alert, serverNow])
	const player = useRef<PlayerHandle>(null)
	const source = state.source
	const { blocked, retry } = useFollow(player, state, serverNow, isMember && !!source && source.kind !== 'external')

	useEffect(() => setPlayerError(null), [source?.kind, source?.id])

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Screening room" />
				<SignInPrompt title="Screening room" body="Sign in to join this movie night’s screening. Only the people in the night can open it." />
			</PageShell>
		)
	}
	if (nightState.status === 'missing' || (night && !isMember)) {
		return (
			<PageShell>
				<Meta title="Screening room" />
				<EmptyState
					icon={<BsCalendar2Event />}
					title="This screening isn’t available"
					body="Only people who joined the movie night can watch together."
					action={<Button component={Link} href="/nights">Your movie nights</Button>}
				/>
			</PageShell>
		)
	}
	if (!night) return <PageShell>{null}</PageShell>

	const pickSource = async (next: WatchSource) => {
		try {
			await controls.setSource(next, state.everyoneControls)
			setChoosing(false)
			toast.success(`Now showing: ${next.title}`)
		} catch (err) {
			console.error(err)
			toast.error('Could not start the screening. Try again.')
		}
	}

	const endScreening = async () => {
		try {
			await controls.setSource(null, state.everyoneControls)
		} catch (err) {
			console.error(err)
			toast.error('Could not end the screening. Try again.')
		}
	}

	const onLocalChange = (playing: boolean, position: number) => {
		if (canControl) controls.report(playing, position)
	}

	const showPicker = isHost && (choosing || !source)

	const goAfk = async () => {
		try {
			// Everyone with the room open can vote; anyone not in the night is left out.
			await afk.start(viewers.map(v => v.uid).filter(uid => night.members.includes(uid)))
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t start the vote. Another one may have just started.')
		}
	}
	const castAfkVote = (pause: boolean) =>
		afk.cast(pause).catch(err => {
			console.error(err)
			toast.error('Your vote didn’t count: the vote may have just ended.')
		})

	return (
		<PageShell>
			<Meta title={`${night.title}: screening room`} />
			<Anchor component={Link} href={nightHref(night.id)} size="sm" color="dimmed">
				← {night.title}
			</Anchor>
			<div className="flex flex-wrap items-end justify-between gap-4 mt-2 mb-6">
				<div>
					<Title order={1}>Screening room</Title>
					<Text color="dimmed" mt={4}>
						{source ? `Now showing: ${source.title}` : isHost ? 'Pick something to watch together.' : 'Waiting for the host to pick something.'}
					</Text>
				</div>
				{isHost && source && !choosing && (
					<Group spacing="xs">
						<Switch
							label="Let everyone play and pause"
							checked={state.everyoneControls}
							onChange={e => controls.setEveryoneControls(e.currentTarget.checked).catch(() => toast.error('Could not change that. Try again.'))}
						/>
						<Button variant="default" onClick={() => setChoosing(true)}>
							Change what’s showing
						</Button>
						<Button variant="subtle" color="gray" leftIcon={<BsStopFill />} onClick={endScreening}>
							End screening
						</Button>
					</Group>
				)}
			</div>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
				<Stack spacing="md">
					{showPicker ? (
						<Paper p="lg" radius="md" style={card}>
							{choosing && (
								<Group position="right" mb="xs">
									<Button size="xs" variant="subtle" color="gray" onClick={() => setChoosing(false)}>
										Keep watching {source?.title}
									</Button>
								</Group>
							)}
							<SourcePicker night={night} onPick={pickSource} />
						</Paper>
					) : !ready ? (
						<AspectRatio ratio={16 / 9}>
							<div style={{ background: 'var(--rr-surface)' }} />
						</AspectRatio>
					) : !source ? (
						<AspectRatio ratio={16 / 9}>
							<div className="flex flex-col items-center justify-center gap-2 rounded-md text-center p-6" style={card}>
								<Text fw={700}>Nothing’s showing yet</Text>
								<Text size="sm" color="dimmed">
									The host picks the film. It’ll appear here for everyone at the same time.
								</Text>
							</div>
						</AspectRatio>
					) : (
						<>
							<AspectRatio ratio={16 / 9}>
								<div className="relative overflow-hidden rounded-md bg-black">
									{source.kind === 'url' && source.url && (
										<VideoFilePlayer key={source.id} ref={player} src={source.url} poster={source.poster || undefined} controls={canControl} onLocalChange={onLocalChange} onError={setPlayerError} />
									)}
									{source.kind === 'youtube' && (
										<YouTubePlayer key={`${source.id}-${canControl}`} ref={player} videoId={source.id} controls={canControl} onLocalChange={onLocalChange} onError={setPlayerError} />
									)}
									{source.kind === 'external' && (
										<TogetherPanel
											source={source}
											state={state}
											serverNow={serverNow}
											canControl={canControl}
											isHost={isHost}
											onPlay={() => controls.report(true, expectedPosition(state, serverNow()))}
											onPause={() => controls.report(false, expectedPosition(state, serverNow()))}
											onRestart={() => controls.startTogether(10).catch(() => toast.error('Could not start the countdown. Try again.'))}
										/>
									)}
									{user && <AfkVoteCard vote={afk.vote} me={user.uid} canControl={canControl} serverNow={serverNow} onVote={castAfkVote} />}
									{blocked && source.kind !== 'external' && (
										<div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(21,22,26,0.75)' }}>
											<Button size="lg" leftIcon={<BsPlayFill />} onClick={retry}>
												Join the screening
											</Button>
										</div>
									)}
								</div>
							</AspectRatio>
							{playerError && (
								<Alert color="red" variant="light">
									{playerError}
								</Alert>
							)}
							<Group position="apart" align="flex-start" spacing="sm" noWrap>
								<Text size="sm" color="dimmed">
									{source.kind === 'external'
										? 'Need a break? Ask the room to pause.'
										: canControl
										? 'Your play, pause and seek go to everyone in the room.'
										: 'The host is in control; your player follows theirs. You can change your own volume and go full screen.'}
								</Text>
								<AfkButton vote={afk.vote} hasSource={!!source} playing={state.playing} serverNow={serverNow} onStart={goAfk} />
							</Group>
						</>
					)}
				</Stack>

				<Stack spacing="lg">
					<Paper p="md" radius="md" style={card}>
						<Title order={3} mb="xs">
							In the room
						</Title>
						{viewers.length === 0 ? (
							<Text size="sm" color="dimmed">
								Just you so far.
							</Text>
						) : (
							<Group spacing={6}>
								{viewers.map(v => (
									<Tooltip key={v.uid} label={v.uid === user?.uid ? 'You' : v.name} withArrow>
										<Avatar src={v.photo || undefined} radius="xl" size={34} imageProps={{ referrerPolicy: 'no-referrer' }}>
											{initialsOf(v.name)}
										</Avatar>
									</Tooltip>
								))}
							</Group>
						)}
					</Paper>
					<NightChat night={night} messages={parts.messages} maxHeight={360} />
				</Stack>
			</div>
		</PageShell>
	)
}
