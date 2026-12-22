'use client'

import { CalendarX2, MailOpen } from 'lucide-react'
import { use, useMemo, useState } from 'react'
import { Link } from '@/components/layout/page-transition'
import { NightChat } from '@/components/movie-night/chat/night-chat'
import { EnableAlertsPrompt } from '@/components/movie-night/enable-alerts-prompt'
import { GuestList } from '@/components/movie-night/guest-list'
import { NightHeader } from '@/components/movie-night/night-header'
import { PickedFilm } from '@/components/movie-night/picked-film'
import { ScreeningBanner } from '@/components/movie-night/screening-banner'
import { Shortlist } from '@/components/movie-night/shortlist'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/auth-provider'
import { useLiveState } from '@/features/movie-night/use-live-playback'
import { useNight, useNightParts } from '@/features/movie-night/use-nights'

/** A movie night: what's on, who's coming, the shortlist and the chat. */
export function NightView({ params }: { params: Promise<{ nightId: string }> }) {
	const { nightId } = use(params)
	const { user } = useAuth()
	const state = useNight(nightId)
	const night = state.status === 'ready' ? state.night : null
	const isMember = !!night && !!user && night.members.includes(user.uid)
	const isInvited = !!night && !!user && night.invited.includes(user.uid)
	const isHost = !!night && night.hostUid === user?.uid
	const parts = useNightParts(nightId, isMember)
	const live = useLiveState(nightId, isMember)
	// Set while deleting or leaving, so the page doesn't flash "not available" on its way out.
	const [departing, setDeparting] = useState(false)
	// Votes from people no longer in the night don't count.
	const votes = useMemo(
		() => (night ? parts.votes.filter(v => night.members.includes(v.uid)) : []),
		[parts.votes, night],
	)

	if (state.status === 'loading' || (state.status === 'missing' && departing))
		return (
			<div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8" aria-busy="true">
				<Skeleton className="h-16 w-2/3" />
				<Skeleton className="h-5 w-1/3" />
				<div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
					<Skeleton className="h-96 rounded-xl" />
					<Skeleton className="h-96 rounded-xl" />
				</div>
			</div>
		)

	if (!night)
		return (
			<div className="mx-auto max-w-2xl px-4 py-20">
				<Empty className="border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<CalendarX2 />
						</EmptyMedia>
						<EmptyTitle className="font-display text-3xl">This movie night isn’t available</EmptyTitle>
						<EmptyDescription>It may have been deleted, or you haven’t been invited.</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button asChild>
							<Link href="/nights">Your movie nights</Link>
						</Button>
					</EmptyContent>
				</Empty>
			</div>
		)

	return (
		<div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
			<Link href="/nights" className="text-sm text-muted-foreground hover:text-foreground">
				← Your movie nights
			</Link>
			<div className="mt-4">
				<NightHeader night={night} isHost={isHost} isMember={isMember} onDeparting={setDeparting} />
			</div>

			{isInvited ? (
				<Empty className="mt-10 max-w-xl border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<MailOpen />
						</EmptyMedia>
						<EmptyTitle>{night.hostName} invited you</EmptyTitle>
						<EmptyDescription>
							Join to see the shortlist, vote and chat. Everyone in the night will see your name.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button asChild>
							<Link href="/nights">Answer the invitation</Link>
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<div className="mt-8 space-y-6">
					{isMember && <EnableAlertsPrompt />}
					{isMember && <ScreeningBanner nightId={night.id} source={live.state.source} isHost={isHost} />}
					<div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
						<div className="space-y-6">
							{night.picked && <PickedFilm night={night} isHost={isHost} />}
							{!night.picked && <Shortlist night={night} picks={parts.picks} votes={votes} isHost={isHost} />}
							<GuestList night={night} isHost={isHost} />
						</div>
						<div className="lg:sticky lg:top-20 lg:self-start">
							<NightChat night={night} messages={parts.messages} maxHeight={520} />
						</div>
					</div>
				</div>
			)}
		</div>
	)
}
