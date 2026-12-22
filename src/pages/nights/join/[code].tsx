import Meta from '@/components/Seo'
import { EmptyState } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { isMemberOf, joinWithInvite, loadInvite, nightHref } from '@/features/nights/firestore'
import { InviteInfo, InviteState, inviteState, isInviteCode } from '@/features/nights/invite'
import { formatWhen } from '@/features/nights/logic'
import PageShell from '@/layout/PageShell'
import { fetchInvite } from '@/server/nightInvites'
import { Alert, Button, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import { GetServerSideProps } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCalendar2Event, BsLink45Deg, BsTicketPerforated } from 'react-icons/bs'

const card = { background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }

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

interface Props {
	/** The invite as the server read it: null if there's no such link, undefined (left out) if it couldn't check. */
	initial?: InviteInfo | null
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params }) => {
	const code = typeof params?.code === 'string' ? params.code : ''
	const initial = await fetchInvite(code)
	return { props: initial === undefined ? {} : { initial } }
}

/** /nights/join/{code}: someone opened an invite link. Sign in if needed, then join with one click. */
export default function JoinNight({ initial }: Props) {
	const router = useRouter()
	const code = router.query.code
	const { user, profile, loading: authLoading, signIn } = useAuth()
	const [invite, setInvite] = useState<InviteInfo | null | undefined>(initial)
	const [member, setMember] = useState<boolean | null>(null)
	const [joining, setJoining] = useState(false)
	const [error, setError] = useState<string | null>(null)
	// Set when they sign in from this page, so joining carries on without a second click.
	const joinAfterSignIn = useRef(false)

	// Only when the server couldn't check the link.
	useEffect(() => {
		if (!router.isReady || initial !== undefined) return
		if (!isInviteCode(code)) {
			setInvite(null)
			return
		}
		loadInvite(code)
			.then(setInvite)
			.catch(err => {
				console.error(err)
				setInvite(null)
			})
	}, [router.isReady, code, initial])

	useEffect(() => {
		setMember(null)
		if (!invite || !user) return
		isMemberOf(invite.nightId, user.uid).then(setMember)
	}, [invite, user])

	// Already in: straight to the night.
	useEffect(() => {
		if (member && invite) {
			toast.success('You’re already in this movie night')
			router.replace(nightHref(invite.nightId))
		}
	}, [member, invite, router])

	const state = invite ? inviteState(invite, Date.now()) : null
	// Formatted in the visitor's browser, so it's in their time zone (the server's could differ).
	const [when, setWhen] = useState<string | null | undefined>(undefined)
	useEffect(() => setWhen(invite?.scheduledAt ? formatWhen(new Date(invite.scheduledAt)) : null), [invite])

	const join = useCallback(async () => {
		if (!invite || !user) return
		setJoining(true)
		setError(null)
		try {
			await joinWithInvite(invite, user, profile)
			toast.success(`You’re in! Welcome to “${invite.title}”`)
			router.replace(nightHref(invite.nightId))
		} catch (err) {
			console.error(err)
			// The link may have changed while the page was open: show why if so.
			const fresh = await loadInvite(invite.code).catch(() => null)
			setInvite(fresh)
			if (fresh && inviteState(fresh, Date.now()) === 'valid') {
				setError('Couldn’t join. The movie night may be full, or the host may have just made a new link. Ask them for the latest one.')
			}
			setJoining(false)
		}
	}, [invite, user, profile, router])

	useEffect(() => {
		if (joinAfterSignIn.current && user && member === false && state === 'valid' && !joining) {
			joinAfterSignIn.current = false
			join()
		}
	}, [user, member, state, joining, join])

	if (invite === undefined || (invite && state === 'valid' && user && member === null)) {
		return (
			<PageShell>
				<Meta title="Movie night invite" />
				<div className="flex justify-center py-24">
					<Loader />
				</div>
			</PageShell>
		)
	}

	if (!invite) {
		return (
			<PageShell>
				<Meta title="Invite link not found" />
				<EmptyState
					icon={<BsLink45Deg />}
					title="This invite link doesn’t work"
					body="It may be mistyped, or the movie night was deleted. Ask whoever sent it for a new link."
					action={
						<Button component={Link} href="/nights">
							Your movie nights
						</Button>
					}
				/>
			</PageShell>
		)
	}

	if (state !== 'valid') {
		const { title, body } = DEAD_LINK[state as Exclude<InviteState, 'valid'>](invite)
		return (
			<PageShell>
				<Meta title={title} />
				<EmptyState
					icon={<BsCalendar2Event />}
					title={title}
					body={body}
					action={
						<Button component={Link} href="/nights" variant="default">
							Plan your own movie night
						</Button>
					}
				/>
			</PageShell>
		)
	}

	return (
		<PageShell>
			<Meta
				title={`Join “${invite.title}”`}
				description={`${invite.hostName} invited you to a movie night on ReelRiot.`}
				share={{
					title: `Join “${invite.title}” on ReelRiot`,
					description: `${invite.hostName} invited you to a movie night. Suggest movies, vote, chat and watch together.`,
				}}
			/>
			<div className="flex justify-center py-16">
				<Paper p="xl" radius="md" w="100%" maw={460} style={card}>
					<Stack spacing="xs" align="center" ta="center">
						<BsTicketPerforated size={30} style={{ color: 'var(--rr-muted)' }} aria-hidden />
						<Text size="sm" color="dimmed" mt={4}>
							{invite.hostName} invited you to a movie night
						</Text>
						<Title order={1} className="break-words">
							{invite.title}
						</Title>
						<Text color="dimmed" style={{ minHeight: 24 }}>
							{when === undefined ? '' : when ?? 'Date still to be decided'}
						</Text>
						<Text size="sm" color="dimmed" maw={340} mt={4}>
							Join to suggest movies, vote on the pick, chat, and watch together in the screening room.
						</Text>

						{error && (
							<Alert color="red" variant="light" mt="sm" ta="left" w="100%">
								{error}
							</Alert>
						)}

						{authLoading ? (
							<Button size="md" mt="md" loading>
								Checking your account
							</Button>
						) : user ? (
							<Button size="md" mt="md" onClick={join} loading={joining}>
								Join movie night
							</Button>
						) : (
							<>
								<Button
									size="md"
									mt="md"
									onClick={async () => {
										joinAfterSignIn.current = true
										try {
											await signIn()
										} catch {
											joinAfterSignIn.current = false
										}
									}}
								>
									Sign in with Google to join
								</Button>
								<Text size="xs" color="dimmed">
									You’ll join as soon as you’re signed in.
								</Text>
							</>
						)}
					</Stack>
				</Paper>
			</div>
		</PageShell>
	)
}
