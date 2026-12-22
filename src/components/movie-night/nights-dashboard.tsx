'use client'

import { CalendarPlus, Popcorn, TriangleAlert } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ScribbleMark } from '@/components/brand/scribble'
import { usePageTransition } from '@/components/layout/page-transition'
import { NightCard } from '@/components/movie-night/night-card'
import { NightFormDialog } from '@/components/movie-night/night-form-dialog'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/auth-provider'
import { groupNights } from '@/features/movie-night/night-groups'
import { acceptInvite, declineInvite, nightHref, type Night } from '@/features/movie-night/night-repository'
import { useMyNights } from '@/features/movie-night/use-nights'

/** Your movie nights: invitations to answer, what's coming up, what's still being planned, and past nights. */
export function NightsDashboard() {
	const { user, profile } = useAuth()
	const { nights, invites, loading, error } = useMyNights()
	const params = useSearchParams()
	const { navigate } = usePageTransition()
	const [busy, setBusy] = useState<string | null>(null)
	const groups = useMemo(() => groupNights(nights), [nights])

	// /nights?new=1 opens the planner straight away (from "Host a movie night" elsewhere), including when
	// it's clicked while already here.
	const wantsNew = params.get('new') === '1'
	const [creating, setCreating] = useState(wantsNew)
	const [sawNew, setSawNew] = useState(wantsNew)
	if (wantsNew !== sawNew) {
		setSawNew(wantsNew)
		if (wantsNew) setCreating(true)
	}
	const changeCreating = (open: boolean) => {
		setCreating(open)
		// Closing drops ?new=1, so a reload doesn't open it again.
		if (!open && wantsNew) window.history.replaceState(null, '', '/nights')
	}

	const answer = async (night: Night, accept: boolean) => {
		if (!user) return
		setBusy(night.id)
		try {
			if (accept) {
				await acceptInvite(night.id, user.uid)
				toast.success(`You’re in for ${night.title}`)
				navigate(nightHref(night.id))
			} else {
				await declineInvite(night.id, user.uid)
				toast.success('Invitation declined')
			}
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t answer the invitation. Try again.')
		} finally {
			setBusy(null)
		}
	}

	const firstName = (profile?.displayName ?? '').split(' ')[0]

	return (
		<div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
			<div className="flex flex-wrap items-end justify-between gap-6">
				<div>
					<h1 className="text-6xl leading-[0.9] sm:text-7xl">
						{firstName ? `Evening, ${firstName}` : 'Your movie nights'}
					</h1>
					<p className="mt-3 text-muted-foreground">Plan the next one, or pick up where your group left off.</p>
				</div>
				<Button size="lg" onClick={() => setCreating(true)}>
					<CalendarPlus /> Plan a movie night
				</Button>
			</div>
			<NightFormDialog open={creating} onOpenChange={changeCreating} />

			<div className="mt-12 space-y-14">
				{loading ? (
					<div className="space-y-3" aria-busy="true">
						<Skeleton className="h-28 rounded-xl" />
						<Skeleton className="h-28 rounded-xl" />
					</div>
				) : error ? (
					<Empty className="border">
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<TriangleAlert />
							</EmptyMedia>
							<EmptyTitle>Couldn’t load your movie nights</EmptyTitle>
							<EmptyDescription>Check your connection, then try again.</EmptyDescription>
						</EmptyHeader>
						<EmptyContent>
							<Button variant="outline" onClick={() => window.location.reload()}>
								Try again
							</Button>
						</EmptyContent>
					</Empty>
				) : (
					<>
						{invites.length > 0 && (
							<Section title="You’re invited" count={invites.length}>
								{invites.map(night => (
									<NightCard
										key={night.id}
										night={night}
										linked={false}
										footer={
											<div className="mt-2 flex gap-2">
												<Button size="sm" onClick={() => answer(night, true)} disabled={busy === night.id}>
													Join
												</Button>
												<Button
													size="sm"
													variant="ghost"
													onClick={() => answer(night, false)}
													disabled={busy === night.id}
												>
													Decline
												</Button>
											</div>
										}
									/>
								))}
							</Section>
						)}
						{groups.upcoming.length > 0 && (
							<Section title="Coming up" count={groups.upcoming.length}>
								{groups.upcoming.map(n => (
									<NightCard key={n.id} night={n} />
								))}
							</Section>
						)}
						{groups.planning.length > 0 && (
							<Section title="Still planning" count={groups.planning.length}>
								{groups.planning.map(n => (
									<NightCard key={n.id} night={n} />
								))}
							</Section>
						)}
						{nights.length === 0 && invites.length === 0 && (
							<Empty className="border border-dashed py-16">
								<EmptyHeader>
									<EmptyMedia variant="icon">
										<Popcorn />
									</EmptyMedia>
									<EmptyTitle className="font-display text-3xl">The house lights are still up</EmptyTitle>
									<EmptyDescription>
										Plan your first movie night: give it a name, invite friends with a link, and pick the film together.
									</EmptyDescription>
								</EmptyHeader>
								<EmptyContent>
									<Button onClick={() => setCreating(true)}>
										<CalendarPlus /> Plan a movie night
									</Button>
								</EmptyContent>
							</Empty>
						)}
						{groups.past.length > 0 && (
							<Section title="Past nights" count={groups.past.length}>
								{groups.past.map(n => (
									<NightCard key={n.id} night={n} past />
								))}
							</Section>
						)}
					</>
				)}
			</div>
		</div>
	)
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
	return (
		<section aria-label={title}>
			<h2 className="relative mb-5 inline-flex items-baseline gap-3 text-3xl">
				{title}
				<span className="font-sans text-sm font-medium tracking-normal text-muted-foreground tabular-nums">
					{count}
				</span>
				{title === 'You’re invited' && (
					<ScribbleMark shape="underline" className="absolute -bottom-2 left-0 h-2 w-full" />
				)}
			</h2>
			<div className="grid gap-3 md:grid-cols-2">{children}</div>
		</section>
	)
}
