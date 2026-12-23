'use client'

import { CalendarX2, Dices, Play, Sparkles, Square } from 'lucide-react'
import { use, useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Link } from '@/components/layout/page-transition'
import { NightChat } from '@/components/movie-night/chat/night-chat'
import { LudoGame } from '@/components/movie-night/ludo/ludo-game'
import { ludoInvite } from '@/components/movie-night/ludo/ludo-entry'
import { AfkButton, AfkVoteCard } from '@/components/movie-night/screening/afk-vote'
import { FilmAssistant } from '@/components/movie-night/screening/film-assistant'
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
import { nightHref } from '@/features/movie-night/logic'
import { expectedPosition, type WatchSource } from '@/features/movie-night/playback'
import { useAfkVote } from '@/features/movie-night/use-afk-vote'
import { useLiveControls, useLiveState, useServerOffset, useViewers } from '@/features/movie-night/use-live-playback'
import { useNight, useNightParts } from '@/features/movie-night/use-nights'
import { useScreeningSync } from '@/features/movie-night/use-screening-sync'
import { afkVoters, can, canControlPlayback, isIn, roleIn } from '@/features/movie-night/night-roles'

function Theatre({ children }: { children: React.ReactNode }) {
	return <div className="dark grain relative min-h-[calc(100dvh-4rem)] bg-background text-foreground">{children}</div>
}

export function ScreeningRoom({ params }: { params: Promise<{ nightId: string }> }) {
	const { nightId } = use(params)
	const { user } = useAuth()
	const nightState = useNight(nightId)
	const night = nightState.status === 'ready' ? nightState.night : null
	const role = night ? roleIn(night, user?.uid) : 'outsider'
	const isMember = isIn(role)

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
	const alerts = useAlerts()
	const canControl = canControlPlayback(role, state.everyoneControls)
	const [choosing, setChoosing] = useState(false)
	const [playerError, setPlayerError] = useState<string | null>(null)
	const [assistantOpen, setAssistantOpen] = useState(false)
	const [gamesOpen, setGamesOpen] = useState(false)

	const afkVote = afk.vote
	const announceAfk = alerts.afk
	useEffect(() => announceAfk(nightId, afkVote, serverNow()), [announceAfk, nightId, afkVote, serverNow])

	const player = useRef<PlayerHandle>(null)
	const source = state.source
	const { blocked, join, onLocalChange, onReady } = useScreeningSync({
		player,
		state,
		serverNow,
		active: isMember && !!source && source.kind !== 'external',
		canControl,
		report: controls.report,
	})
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

	const goAfk = async () => {
		try {
			await afk.start(afkVoters(night, viewers))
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

	const isHost = can(role, 'start-screening')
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
											onChange={onLocalChange}
											onError={setPlayerError}
										/>
									)}
									{source.kind === 'youtube' && (
										<YouTubePlayer
											key={`${source.id}-${canControl}`}
											ref={player}
											videoId={source.id}
											controls={canControl}
											onChange={onLocalChange}
											onError={setPlayerError}
											onReady={onReady}
										/>
									)}
									{source.kind === 'external' && (
										<div className="h-full bg-card">
											<TogetherPanel
												source={source}
												state={state}
												serverNow={serverNow}
												canControl={canControl}
												role={role}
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
											<Button size="lg" onClick={join}>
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
									<div className="flex flex-wrap items-center gap-2">
										<Button
											variant={assistantOpen ? 'secondary' : 'outline'}
											aria-expanded={assistantOpen}
											aria-controls="film-assistant"
											onClick={() => setAssistantOpen(open => !open)}
										>
											<Sparkles /> {assistantOpen ? 'Close the assistant' : 'Ask about the film'}
										</Button>
										<AfkButton
											vote={afk.vote}
											hasSource={!!source}
											playing={state.playing}
											serverNow={serverNow}
											onStart={goAfk}
										/>
									</div>
								</div>
							</>
						)}
					</div>

					<div className="space-y-6">
						{assistantOpen && source && (
							<div id="film-assistant">
								<FilmAssistant
									state={state}
									serverNow={serverNow}
									picked={night.picked}
									onClose={() => setAssistantOpen(false)}
								/>
							</div>
						)}
						{gamesOpen ? (
							<LudoGame
								nightId={night.id}
								variant="panel"
								moviePlaying={!!source && state.playing}
								host={{ uid: night.hostUid, name: night.hostName }}
								invite={ludoInvite(night)}
								onClose={() => setGamesOpen(false)}
								returnTo={
									<Button variant="ghost" onClick={() => setGamesOpen(false)}>
										Back to the film
									</Button>
								}
							/>
						) : (
							<div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
								<p className="text-sm text-muted-foreground">
									{state.playing ? 'Ludo is here for the break.' : 'Waiting for everyone? Play a game of Ludo.'}
								</p>
								<Button size="sm" variant="outline" onClick={() => setGamesOpen(true)}>
									<Dices /> Ludo
								</Button>
							</div>
						)}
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
