'use client'

import { CalendarX2, Link2Off, Ticket } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Link, usePageTransition } from '@/components/layout/page-transition'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'
import { inviteState, isInviteCode, type InviteInfo, type InviteState } from '@/features/movie-night/invite'
import { formatWhen } from '@/features/movie-night/logic'
import { isMemberOf, joinWithInvite, loadInvite, nightHref } from '@/features/movie-night/night-repository'
import { useNow } from '@/hooks/use-now'

const DEAD_LINK: Record<Exclude<InviteState, 'valid'>, (invite: InviteInfo) => { title: string; body: string }> = {
	revoked: invite => ({
		title: 'This invite link was turned off',
		body: `${invite.hostName} turned this link off or made a new one. Ask them for the latest link to “${invite.title}”.`,
	}),
	expired: invite => ({
		title: 'This invite link has expired',
		body: `Invite links last two weeks. Ask ${invite.hostName} for a new link to “${invite.title}”.`,
	}),
	ended: invite => ({
		title: 'This movie night has ended',
		body: `“${invite.title}” has already happened, so its invite link no longer works.`,
	}),
}

function Centered({ children }: { children: React.ReactNode }) {
	return <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 py-16">{children}</div>
}

/** /join/{code}: someone opened an invite link. Sign in if needed, then join with one click. */
export function JoinNight({ code, initial }: { code: string; initial: InviteInfo | null | undefined }) {
	const { user, profile, status } = useAuth()
	const params = useSearchParams()
	const { navigate } = usePageTransition()
	const [invite, setInvite] = useState<InviteInfo | null | undefined>(
		initial === undefined && !isInviteCode(code) ? null : initial,
	)
	const [joining, setJoining] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const now = useNow()
	const autoJoin = useRef(params.get('join') === '1')

	// Only when the server couldn't check the link.
	useEffect(() => {
		if (initial !== undefined || !isInviteCode(code)) return
		loadInvite(code)
			.then(setInvite)
			.catch(() => setInvite(null))
	}, [code, initial])

	// Whether they're already in the night: checked once per night and person.
	const memberKey = invite && user ? `${invite.nightId}:${user.uid}` : null
	const [memberOf, setMemberOf] = useState<{ key: string; member: boolean } | null>(null)
	useEffect(() => {
		if (!memberKey) return
		const [nightId, uid] = memberKey.split(':') as [string, string]
		isMemberOf(nightId, uid).then(member => setMemberOf({ key: memberKey, member }))
	}, [memberKey])
	const member = memberKey && memberOf?.key === memberKey ? memberOf.member : null

	// Already in: straight to the night.
	useEffect(() => {
		if (member && invite) {
			toast.success('You’re already in this movie night')
			navigate(nightHref(invite.nightId), { replace: true })
		}
	}, [member, invite, navigate])

	const state = invite && now ? inviteState(invite, now) : null

	const join = useCallback(async () => {
		if (!invite || !user) return
		setJoining(true)
		setError(null)
		try {
			await joinWithInvite(invite, user, profile)
			toast.success(`You’re in. Welcome to “${invite.title}”`)
			navigate(nightHref(invite.nightId), { replace: true })
		} catch (err) {
			console.error(err)
			// The link may have changed while the page was open: show why if so.
			const fresh = await loadInvite(invite.code).catch(() => null)
			setInvite(fresh)
			if (fresh && inviteState(fresh, Date.now()) === 'valid')
				setError(
					'Couldn’t join. The movie night may be full, or the host may have just made a new link. Ask them for the latest one.',
				)
			setJoining(false)
		}
	}, [invite, user, profile, navigate])

	// Back from signing in to join: carry on without a second click.
	useEffect(() => {
		if (autoJoin.current && user && member === false && state === 'valid' && !joining) {
			autoJoin.current = false
			join()
		}
	}, [user, member, state, joining, join])

	if (invite === undefined || (invite && !now) || (invite && state === 'valid' && user && member === null))
		return (
			<Centered>
				<Spinner className="size-6 text-primary" />
			</Centered>
		)

	if (!invite)
		return (
			<Centered>
				<Empty className="border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<Link2Off />
						</EmptyMedia>
						<EmptyTitle className="font-display text-3xl">This invite link doesn’t work</EmptyTitle>
						<EmptyDescription>
							It may be mistyped, or the movie night was deleted. Ask whoever sent it for a new link.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button asChild>
							<Link href="/">Go to Houselights</Link>
						</Button>
					</EmptyContent>
				</Empty>
			</Centered>
		)

	if (state !== 'valid') {
		const { title, body } = DEAD_LINK[state as Exclude<InviteState, 'valid'>](invite)
		return (
			<Centered>
				<Empty className="border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<CalendarX2 />
						</EmptyMedia>
						<EmptyTitle className="font-display text-3xl">{title}</EmptyTitle>
						<EmptyDescription>{body}</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button asChild variant="outline">
							<Link href={user ? '/nights?new=1' : '/sign-up'}>Plan your own movie night</Link>
						</Button>
					</EmptyContent>
				</Empty>
			</Centered>
		)
	}

	const when = invite.scheduledAt ? formatWhen(new Date(invite.scheduledAt)) : null
	const back = `/join/${invite.code}?join=1`

	return (
		<Centered>
			<div
				className="ticket w-full overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-black/30"
				style={{ ['--tear' as string]: '68%' }}
			>
				<div className="grain relative bg-velvet px-6 py-8 text-[#f5eee8] sm:px-8">
					<p className="flex items-center gap-2 text-sm text-[#f5eee8]/75">
						<Ticket className="size-4 text-bulb" aria-hidden /> {invite.hostName} invited you to a movie night
					</p>
					<h1 className="mt-3 text-5xl leading-[0.9] break-words sm:text-6xl">{invite.title}</h1>
					<p className="mt-3 text-[#f5eee8]/80">{when ?? 'Date to be decided'}</p>
				</div>
				<div className="space-y-4 border-t border-dashed px-6 py-6 sm:px-8">
					{error && (
						<Alert variant="destructive">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					)}
					{user ? (
						<>
							<Button size="lg" className="w-full" disabled={joining} onClick={join}>
								{joining && <Spinner />} Join the movie night
							</Button>
							<p className="text-center text-sm text-muted-foreground">Everyone in the night will see your name.</p>
						</>
					) : status === 'loading' ? (
						<div className="flex justify-center py-2">
							<Spinner />
						</div>
					) : (
						<>
							<Button size="lg" className="w-full" asChild>
								<Link href={`/sign-up?next=${encodeURIComponent(back)}`}>Create an account to join</Link>
							</Button>
							<p className="text-center text-sm text-muted-foreground">
								Already have one?{' '}
								<Link
									href={`/sign-in?next=${encodeURIComponent(back)}`}
									className="font-medium text-foreground underline underline-offset-4"
								>
									Sign in
								</Link>
							</p>
						</>
					)}
				</div>
			</div>
		</Centered>
	)
}
