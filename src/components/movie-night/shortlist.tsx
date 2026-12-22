'use client'

import { Check, Dices, Film, Trophy, X } from 'lucide-react'
import Image from 'next/image'
import { useMemo } from 'react'
import { toast } from 'sonner'
import { Link } from '@/components/layout/page-transition'
import { MoviePicker } from '@/components/movie-night/movie-picker'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/features/auth/auth-provider'
import { PICKS_MAX, leaders, pickRandom, tallyVotes } from '@/features/movie-night/logic'
import { type Night, type Pick } from '@/features/movie-night/night-repository'
import { useNightActions } from '@/features/movie-night/use-night-actions'
import { movieHref } from '@/features/movies/movie'
import { cn } from '@/lib/utils'
import { can, canRemove, type NightRole } from '@/features/movie-night/night-roles'

export function Shortlist({
	night,
	picks,
	votes,
	role,
}: {
	night: Night
	picks: Pick[]
	votes: { uid: string; tmdbId: string }[]
	role: NightRole
}) {
	const { user } = useAuth()
	const actions = useNightActions(night)
	const counts = useMemo(
		() =>
			tallyVotes(
				picks.map(p => p.tmdbId),
				votes,
			),
		[picks, votes],
	)
	const top = useMemo(() => leaders(counts), [counts])
	const mine = votes.find(v => v.uid === user?.uid)?.tmdbId ?? null
	const taken = useMemo(() => new Set(picks.map(p => p.tmdbId)), [picks])
	const sorted = useMemo(
		() => [...picks].sort((a, b) => (counts.get(b.tmdbId) ?? 0) - (counts.get(a.tmdbId) ?? 0)),
		[picks, counts],
	)
	const totalVotes = Array.from(counts.values()).reduce((a, b) => a + b, 0)
	const byId = (id: string | null) => picks.find(p => p.tmdbId === id) ?? null

	const settle = async (pick: Pick | null, how: string) => {
		if (!actions || !pick) return
		try {
			await actions.picks.settle({
				tmdbId: pick.tmdbId,
				title: pick.title,
				year: pick.year,
				poster: pick.poster,
			})
			toast.success(`${how}: ${pick.title}`)
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t set the film. Try again.')
		}
	}

	return (
		<Card>
			<CardHeader className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<CardTitle className="font-display text-3xl">Shortlist</CardTitle>
					<CardDescription>Everyone can suggest films and vote for one.</CardDescription>
				</div>
				{can(role, 'settle-pick') && picks.length > 0 && (
					<div className="flex flex-wrap gap-2">
						<Tooltip>
							<TooltipTrigger asChild>
								<span>
									<Button
										size="sm"
										variant="outline"
										disabled={top.length !== 1}
										onClick={() => settle(byId(top[0] ?? null), 'Winner picked')}
									>
										<Trophy /> Pick the winner
									</Button>
								</span>
							</TooltipTrigger>
							{top.length !== 1 && (
								<TooltipContent>{top.length > 1 ? 'It’s a tie: break it at random.' : 'No votes yet.'}</TooltipContent>
							)}
						</Tooltip>
						<Button
							size="sm"
							variant="outline"
							onClick={() => settle(byId(pickRandom(top.length ? top : picks.map(p => p.tmdbId))), 'Picked at random')}
						>
							<Dices /> {top.length > 1 ? 'Break the tie' : 'Pick at random'}
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				{picks.length < PICKS_MAX ? (
					<MoviePicker
						taken={taken}
						onPick={async movie => {
							if (!actions) return
							try {
								await actions.picks.add(movie)
								toast.success(`${movie.title} added to the shortlist`)
							} catch {
								toast.error('Couldn’t add that film. Try again.')
							}
						}}
					/>
				) : (
					<p className="text-sm text-muted-foreground">
						The shortlist is full ({PICKS_MAX} films). Remove one to suggest another.
					</p>
				)}
				{picks.length === 0 ? (
					<div className="flex items-center gap-3 rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
						<Film className="size-5 shrink-0" aria-hidden />
						Nothing on the shortlist yet. Search above to suggest the first film.
					</div>
				) : (
					<ul className="divide-y">
						{sorted.map(p => {
							const n = counts.get(p.tmdbId) ?? 0
							const chosen = mine === p.tmdbId
							const leading = top.length === 1 && top[0] === p.tmdbId
							return (
								<li key={p.tmdbId} className="flex items-center gap-3 py-3">
									<Link
										href={movieHref(p.tmdbId)}
										className="relative h-[66px] w-11 shrink-0 overflow-hidden rounded bg-muted"
									>
										{p.poster && <Image src={p.poster} alt="" fill sizes="44px" className="object-cover" />}
									</Link>
									<div className="min-w-0 flex-1">
										<Link href={movieHref(p.tmdbId)} className="line-clamp-1 font-medium hover:underline">
											{p.title}
										</Link>
										<p className="text-xs text-muted-foreground">
											{p.year ? `${p.year}, ` : ''}suggested by {p.addedBy === user?.uid ? 'you' : p.addedByName}
										</p>
										<div className="mt-1.5 h-1 w-full max-w-48 overflow-hidden rounded-full bg-muted" aria-hidden>
											<div
												className={cn(
													'h-full rounded-full transition-all',
													leading ? 'bg-primary' : 'bg-muted-foreground/40',
												)}
												style={{ width: `${totalVotes ? (n / totalVotes) * 100 : 0}%` }}
											/>
										</div>
									</div>
									<span
										className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums"
										aria-label={`${n} ${n === 1 ? 'vote' : 'votes'}`}
									>
										{n} {n === 1 ? 'vote' : 'votes'}
									</span>
									<Button
										size="sm"
										variant={chosen ? 'default' : 'outline'}
										aria-pressed={chosen}
										onClick={() =>
											actions &&
											(chosen ? actions.picks.clearVote() : actions.picks.vote(p.tmdbId)).catch(() =>
												toast.error('Couldn’t save your vote. Try again.'),
											)
										}
									>
										{chosen && <Check />}
										{chosen ? 'Voted' : 'Vote'}
									</Button>
									{canRemove(role, p, user?.uid) && (
										<Tooltip>
											<TooltipTrigger asChild>
												<Button
													size="icon-sm"
													variant="ghost"
													aria-label={`Remove ${p.title}`}
													onClick={() =>
														actions?.picks.remove(p.tmdbId).catch(() => toast.error('Couldn’t remove it. Try again.'))
													}
												>
													<X />
												</Button>
											</TooltipTrigger>
											<TooltipContent>Remove from the shortlist</TooltipContent>
										</Tooltip>
									)}
								</li>
							)
						})}
					</ul>
				)}
			</CardContent>
		</Card>
	)
}
