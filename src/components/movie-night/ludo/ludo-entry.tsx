'use client'

import { ArrowLeft, CalendarX2, Dices } from 'lucide-react'
import { use } from 'react'
import { Link } from '@/components/layout/page-transition'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAuth } from '@/features/auth/auth-provider'
import { useLudo } from '@/features/ludo/use-ludo'
import { invitePath } from '@/features/movie-night/invite'
import { nightHref } from '@/features/movie-night/logic'
import { type Night } from '@/features/movie-night/night-repository'
import { isIn, roleIn } from '@/features/movie-night/night-roles'
import { useNight } from '@/features/movie-night/use-nights'
import { LudoGame } from './ludo-game'

export const ludoHref = (nightId: string) => `${nightHref(nightId)}/ludo`

export const ludoInvite = (night: Night) =>
	night.inviteCode ? { path: invitePath(night.inviteCode), open: true } : { path: ludoHref(night.id), open: false }

export function LudoPage({ params }: { params: Promise<{ nightId: string }> }) {
	const { nightId } = use(params)
	const { user } = useAuth()
	const state = useNight(nightId)
	const night = state.status === 'ready' ? state.night : null
	const member = night ? isIn(roleIn(night, user?.uid)) : false

	return (
		<div className="dark grain relative min-h-[calc(100dvh-4rem)] bg-background text-foreground">
			<div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 lg:px-8">
				{state.status === 'loading' ? (
					<Skeleton className="aspect-square w-full max-w-2xl rounded-2xl" />
				) : !night || !member ? (
					<Empty className="mx-auto max-w-2xl border">
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<CalendarX2 />
							</EmptyMedia>
							<EmptyTitle className="font-display text-3xl">This table isn’t available</EmptyTitle>
							<EmptyDescription>Only people who joined the movie night can play its Ludo games.</EmptyDescription>
						</EmptyHeader>
						<EmptyContent>
							<Button asChild>
								<Link href="/nights">Your movie nights</Link>
							</Button>
						</EmptyContent>
					</Empty>
				) : (
					<>
						<Link
							href={nightHref(night.id)}
							className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
						>
							<ArrowLeft className="size-4" /> {night.title}
						</Link>
						<LudoGame
							nightId={night.id}
							variant="page"
							host={{ uid: night.hostUid, name: night.hostName }}
							invite={ludoInvite(night)}
							returnTo={
								<Button variant="ghost" asChild>
									<Link href={nightHref(night.id)}>
										<ArrowLeft /> Return to Movie Night
									</Link>
								</Button>
							}
						/>
					</>
				)}
			</div>
		</div>
	)
}

export function LudoTeaser({ night }: { night: Night }) {
	const { table, ready } = useLudo(night.id)
	const players =
		table.status === 'lobby'
			? table.seats
			: (table.match?.order ?? []).map(uid => table.seats.find(s => s.uid === uid)).filter(s => !!s)
	const status =
		table.status === 'playing'
			? 'Game on'
			: table.status === 'done'
				? 'Just finished'
				: table.seats.length
					? `${table.seats.length} at the table`
					: 'Open table'

	return (
		<section
			aria-labelledby="ludo-teaser"
			className="grain relative overflow-hidden rounded-xl border bg-card p-4 sm:p-5"
		>
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div className="flex min-w-0 items-center gap-3">
					<span className="grid size-11 shrink-0 place-items-center rounded-xl bg-bulb/15 text-bulb">
						<Dices className="size-6" aria-hidden />
					</span>
					<div className="min-w-0">
						<h2 id="ludo-teaser" className="flex items-center gap-2 font-display text-3xl leading-none">
							Ludo while you wait
							{ready && (
								<Badge variant={table.status === 'playing' ? 'default' : 'outline'} className="font-sans">
									{status}
								</Badge>
							)}
						</h2>
						<p className="mt-1 text-sm text-muted-foreground">2 to 4 players, real dice, live for everyone here.</p>
					</div>
				</div>
				<div className="flex items-center gap-3">
					{players.length > 0 && (
						<ul className="flex -space-x-2" aria-label="At the table">
							{players.slice(0, 4).map(p => (
								<li key={p.uid}>
									<UserAvatar name={p.name} photo={p.photo} size="sm" className="ring-2 ring-card" />
								</li>
							))}
						</ul>
					)}
					<Button asChild>
						<Link href={ludoHref(night.id)}>{table.status === 'playing' ? 'Watch or play' : 'Open Ludo'}</Link>
					</Button>
				</div>
			</div>
		</section>
	)
}
