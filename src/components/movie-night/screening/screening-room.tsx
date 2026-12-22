'use client'

import { CalendarX2, Play, Square } from 'lucide-react'
import { use, useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Link } from '@/components/layout/page-transition'
import { NightChat } from '@/components/movie-night/chat/night-chat'
import { AfkButton, AfkVoteCard } from '@/components/movie-night/screening/afk-vote'
import { VideoFilePlayer, YouTubePlayer, type PlayerHandle } from '@/components/movie-night/screening/players'
import { SourcePicker } from '@/components/movie-night/screening/source-picker'
import { TogetherPanel } from '@/components/movie-night/screening/together-panel'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAlerts } from '@/features/alerts/alerts-provider'
import { useAuth } from '@/features/auth/auth-provider'
import { deadlineOf, hasVoted } from '@/features/movie-night/afk'
import { nightHref } from '@/features/movie-night/night-repository'
import {
	DRIFT_LIMIT,
	expectedPosition,
	needsSeek,
	type PlaybackState,
	type WatchSource,
} from '@/features/movie-night/playback'
import { useAfkVote } from '@/features/movie-night/use-afk-vote'
import { useLiveControls, useLiveState, useServerOffset, useViewers } from '@/features/movie-night/use-live-playback'
import { useNight, useNightParts } from '@/features/movie-night/use-nights'

// Video files seek almost instantly, so they can be held closer to the host than YouTube, whose seeks rebuffer.
const PLAYING_LIMIT = { url: 0.8, youtube: DRIFT_LIMIT, external: DRIFT_LIMIT } as const
// A paused picture should be the host's exact frame.
const PAUSED_LIMIT = 0.25

/**
 * Keeps a player where the shared state says it should be: playing or paused, and close to the shared
 * position. Runs on every change and every two seconds. Reports when the browser blocks playback until the
 * viewer clicks.
 */
function useFollow(
	player: React.RefObject<PlayerHandle | null>,
	state: PlaybackState,
	serverNow: () => number,
	active: boolean,
) {
	const [blocked, setBlocked] = useState(false)
	// Bumped when a player becomes ready, to sync it straight away rather than at the next two-second tick.
	const [nudge, setNudge] = useState(0)
	useEffect(() => {
		if (!active) return
		const apply = async () => {
			const p = player.current
			if (!p) return
			const target = expectedPosition(state, serverNow())
			if (state.playing) {
				if (needsSeek(p.getTime(), target, PLAYING_LIMIT[state.source?.kind ?? 'youtube'])) p.seek(target)
				setBlocked(p.isPaused() ? !(await p.play()) : false)
			} else {
				if (!p.isPaused()) p.pause()
				if (needsSeek(p.getTime(), target, PAUSED_LIMIT)) p.seek(target)
			}
		}
		const first = setTimeout(apply, 0)
		const t = setInterval(apply, 2000)
		return () => {
			clearTimeout(first)
			clearInterval(t)
		}
		// `nudge` isn't read inside: a new value only re-runs the effect to sync now.
	}, [player, state, serverNow, active, nudge])

	/** From a click, so the browser allows sound: jump to the room's position and play. */
	const retry = async () => {
		const p = player.current
		if (!p) return
		p.seek(expectedPosition(state, serverNow()))
		setBlocked(!(await p.play()))
	}
	const resync = useCallback(() => setNudge(n => n + 1), [])
	return { blocked: active && blocked, retry, resync }
}

/** The stage is always dark: the house lights are down in here, whatever the site's theme. */
function Theatre({ children }: { children: React.ReactNode }) {
	return <div className="dark grain relative min-h-[calc(100dvh-4rem)] bg-background text-foreground">{children}</div>
}

/** /nights/{id}/screening: everyone in the night watches the same thing at the same moment. */
export function ScreeningRoom({ params }: { params: Promise<{ nightId: string }> }) {
	const { nightId } = use(params)
	const { user } = useAuth()
	const nightState = useNight(nightId)
	const night = nightState.status === 'ready' ? nightState.night : null
	const isMember = !!night && !!user && night.members.includes(user.uid)
	const isHost = !!night && night.hostUid === user?.uid

	const offset = useServerOffset(nightId, isMember)
	const offsetRef = useRef(offset)
	useEffect(() => {
		offsetRef.current = offset
	}, [offset])
	const serverNow = useCallback(() => Date.now() + offsetRef.current, [])

	const { state, ready } = useLiveState(nightId, isMember)
	const viewers = useViewers(nightId, isMember)
	const parts = useNightParts(nightId, isMember)
	const controls = useLiveControls(nightId, serverNow)
	const afk = useAfkVote(nightId, isMember, serverNow)
	const { alert } = useAlerts()
	const canControl = isHost || state.everyoneControls
	const [choosing, setChoosing] = useState(false)
	const [playerError, setPlayerError] = useState<string | null>(null)

	// A vote someone else started that you can answer: chime here, or a desktop notification if this tab is behind.
	const afkVote = afk.vote
	useEffect(() => {
		if (!afkVote || !user || afkVote.status !== 'open' || afkVote.startedBy === user.uid) return
		if (!afkVote.eligible.includes(user.uid) || hasVoted(afkVote, user.uid) || serverNow() > deadlineOf(afkVote)) return
		alert({
			id: `afk:${nightId}:${afkVote.startedBy}:${afkVote.startedAt}`,
			kind: 'afk',
			title: `${afkVote.startedByName} is going AFK`,
			body: 'Vote now: pause the film for them?',
			href: `/nights/${nightId}/screening`,
		})
	}, [afkVote, user, nightId, alert, serverNow])

	const player = useRef<PlayerHandle>(null)
	const source = state.source
	const { blocked, retry, resync } = useFollow(
		player,
		state,
		serverNow,
		isMember && !!source && source.kind !== 'external',
	)
	const sourceKey = `${source?.kind}:${source?.id}`
	const [errorFor, setErrorFor] = useState(sourceKey)
	if (errorFor !== sourceKey) {
		setErrorFor(sourceKey)
		setPlayerError(null)
	}

	if (nightState.status === 'loading' || (night && isMember && !ready && !source))
		return (
			<Theatre>
				<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" aria-busy="true">
					<Skeleton className="h-12 w-1/2" />
					<div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
						<Skeleton className="aspect-video rounded-xl" />
						<Skeleton className="h-96 rounded-xl" />
					</div>
				</div>
			</Theatre>
		)

	if (!night || !isMember)
		return (
			<div className="mx-auto max-w-2xl px-4 py-20">
				<Empty className="border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<CalendarX2 />
						</EmptyMedia>
						<EmptyTitle className="font-display text-3xl">This screening isn’t available</EmptyTitle>
						<EmptyDescription>Only people who joined the movie night can watch together.</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button asChild>
							<Link href="/nights">Your movie nights</Link>
						</Button>
					</EmptyContent>
				</Empty>
			</div>
		)

	const pickSource = async (next: WatchSource) => {
		try {
			await controls.setSource(next, state.everyoneControls)
			setChoosing(false)
			toast.success(`Now showing: ${next.title}`)
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t start the screening. Try again.')
		}
	}

	const endScreening = () =>
		controls.setSource(null, state.everyoneControls).catch(() => toast.error('Couldn’t end the screening. Try again.'))

	const onLocalChange = (playing: boolean, position: number) => {
		if (canControl) controls.report(playing, position)
	}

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

	const showPicker = isHost && (choosing || !source)

	return (
		<Theatre>
			<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
				<Link href={nightHref(night.id)} className="text-sm text-muted-foreground hover:text-foreground">
					← {night.title}
				</Link>
				<div className="mt-2 mb-6 flex flex-wrap items-end justify-between gap-4">
					<div className="min-w-0">
						<h1 className="text-4xl sm:text-5xl">Screening room</h1>
						<p className="mt-1 text-muted-foreground">
							{source
								? `Now showing: ${source.title}`
								: isHost
									? 'Pick something to watch together.'
									: 'Waiting for the host to pick something.'}
						</p>
					</div>
					{isHost && source && !choosing && (
						<div className="flex flex-wrap items-center gap-3">
							<div className="flex items-center gap-2">
								<Switch
									id="everyone-controls"
									checked={state.everyoneControls}
									onCheckedChange={v =>
										controls.setEveryoneControls(v).catch(() => toast.error('Couldn’t change that. Try again.'))
									}
								/>
								<Label htmlFor="everyone-controls">Everyone can play and pause</Label>
							</div>
							<Button variant="outline" onClick={() => setChoosing(true)}>
								Change what’s showing
							</Button>
							<Button variant="ghost" onClick={endScreening}>
								<Square className="fill-current" /> End screening
							</Button>
						</div>
					)}
				</div>

				<div className="grid gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
					<div className="space-y-4">
						{showPicker ? (
							<div className="rounded-xl border bg-card p-5 sm:p-6">
								{choosing && source && (
									<div className="mb-2 flex justify-end">
										<Button size="sm" variant="ghost" onClick={() => setChoosing(false)}>
											Keep watching {source.title}
										</Button>
									</div>
								)}
								<SourcePicker night={night} onPick={pickSource} />
							</div>
						) : !source ? (
							<div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl border bg-card p-6 text-center">
								<p className="font-display text-3xl">Nothing’s showing yet</p>
								<p className="max-w-sm text-sm text-muted-foreground">
									The host picks the film. It’ll appear here for everyone at the same moment.
								</p>
							</div>
						) : (
							<>
								<div className="relative aspect-video overflow-hidden rounded-xl bg-black shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] ring-1 ring-white/10">
									{source.kind === 'url' && source.url && (
										<VideoFilePlayer
											key={source.id}
											ref={player}
											src={source.url}
											poster={source.poster || undefined}
											controls={canControl}
											onLocalChange={onLocalChange}
											onError={setPlayerError}
										/>
									)}
									{source.kind === 'youtube' && (
										<YouTubePlayer
											key={`${source.id}-${canControl}`}
											ref={player}
											videoId={source.id}
											controls={canControl}
											onLocalChange={onLocalChange}
											onError={setPlayerError}
											onReady={resync}
										/>
									)}
									{source.kind === 'external' && (
										<div className="h-full bg-card">
											<TogetherPanel
												source={source}
												state={state}
												serverNow={serverNow}
												canControl={canControl}
												isHost={isHost}
												onPlay={() => controls.report(true, expectedPosition(state, serverNow()))}
												onPause={() => controls.report(false, expectedPosition(state, serverNow()))}
												onRestart={() =>
													controls
														.startTogether(10)
														.catch(() => toast.error('Couldn’t start the countdown. Try again.'))
												}
											/>
										</div>
									)}
									{user && (
										<AfkVoteCard
											vote={afk.vote}
											me={user.uid}
											canControl={canControl}
											serverNow={serverNow}
											onVote={castAfkVote}
										/>
									)}
									{blocked && source.kind !== 'external' && (
										<div className="absolute inset-0 grid place-items-center bg-black/75">
											<Button size="lg" onClick={retry}>
												<Play className="fill-current" /> Join the screening
											</Button>
										</div>
									)}
								</div>
								{playerError && (
									<Alert variant="destructive">
										<AlertDescription>{playerError}</AlertDescription>
									</Alert>
								)}
								<div className="flex flex-wrap items-start justify-between gap-3">
									<p className="max-w-lg text-sm text-muted-foreground">
										{source.kind === 'external'
											? 'Need a break? Ask the room to pause.'
											: canControl
												? 'Your play, pause and seek go to everyone in the room.'
												: 'The host is in control; your player follows theirs. You can change your own volume and go full screen.'}
									</p>
									<AfkButton
										vote={afk.vote}
										hasSource={!!source}
										playing={state.playing}
										serverNow={serverNow}
										onStart={goAfk}
									/>
								</div>
							</>
						)}
					</div>

					<div className="space-y-6">
						<section className="rounded-xl border bg-card p-4" aria-labelledby="in-the-room">
							<h2 id="in-the-room" className="font-sans text-sm font-semibold">
								In the room
							</h2>
							{viewers.length === 0 ? (
								<p className="mt-2 text-sm text-muted-foreground">Just you so far.</p>
							) : (
								<ul className="mt-3 flex flex-wrap gap-2">
									{viewers.map(v => (
										<li key={v.uid}>
											<Tooltip>
												<TooltipTrigger asChild>
													<span className="relative inline-block" tabIndex={0}>
														<UserAvatar name={v.name} photo={v.photo} />
														<span
															className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-card bg-bulb"
															aria-hidden
														/>
													</span>
												</TooltipTrigger>
												<TooltipContent>{v.uid === user?.uid ? 'You' : v.name}</TooltipContent>
											</Tooltip>
										</li>
									))}
								</ul>
							)}
						</section>
						<NightChat night={night} messages={parts.messages} maxHeight={360} />
					</div>
				</div>
			</div>
		</Theatre>
	)
}
