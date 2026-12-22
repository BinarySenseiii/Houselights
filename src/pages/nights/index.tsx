import NightFormModal from '@/components/nights/NightFormModal'
import Meta from '@/components/Seo'
import { EmptyState, SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { Night, acceptInvite, declineInvite, nightHref } from '@/features/nights/firestore'
import { useMyNights } from '@/features/nights/hooks'
import { formatWhen, phaseOf } from '@/features/nights/logic'
import PageShell from '@/layout/PageShell'
import { Button, Group, Paper, Skeleton, Stack, Text, Title } from '@mantine/core'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCalendar2Event, BsExclamationTriangle, BsPlus } from 'react-icons/bs'

const NightRow = ({ night }: { night: Night }) => {
	const when = night.scheduledAt?.toDate()
	return (
		<Link href={nightHref(night.id)} className="no-underline block">
			<div className="flex items-center gap-4 py-3" style={{ borderBottom: '1px solid var(--rr-line)' }}>
				<div className="shrink-0 w-[44px] h-[66px] relative overflow-hidden rounded" style={{ background: 'var(--rr-surface)' }}>
					{night.picked?.poster ? (
						<Image fill src={night.picked.poster} alt="" sizes="44px" className="object-cover" />
					) : (
						<div className="flex h-full items-center justify-center" style={{ color: 'var(--rr-muted)' }}>
							<BsCalendar2Event aria-hidden />
						</div>
					)}
				</div>
				<div className="min-w-0 flex-1">
					<Text fw={700} color="var(--rr-text)" lineClamp={1}>
						{night.title}
					</Text>
					<Text size="sm" color="dimmed" lineClamp={1}>
						{[when ? formatWhen(when) : 'No date yet', night.picked ? night.picked.title : 'Movie not picked', `${night.members.length} going`].join(' · ')}
					</Text>
				</div>
			</div>
		</Link>
	)
}

export default function NightsPage() {
	const { user, loading: authLoading } = useAuth()
	const { nights, invites, loading, error } = useMyNights()
	const [creating, setCreating] = useState(false)
	const [busy, setBusy] = useState<string | null>(null)
	const router = useRouter()

	const groups = useMemo(() => {
		const time = (n: Night) => n.scheduledAt?.toMillis() ?? 0
		const upcoming = nights.filter(n => phaseOf(n.scheduledAt?.toDate() ?? null) === 'upcoming').sort((a, b) => time(a) - time(b))
		const planning = nights.filter(n => !n.scheduledAt).sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0))
		const past = nights.filter(n => phaseOf(n.scheduledAt?.toDate() ?? null) === 'past').sort((a, b) => time(b) - time(a))
		return { upcoming, planning, past }
	}, [nights])

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Movie nights" />
				<SignInPrompt title="Movie nights" body="Sign in to plan a movie night: invite friends, shortlist movies, vote and chat." />
			</PageShell>
		)
	}

	const answer = async (night: Night, accept: boolean) => {
		if (!user) return
		setBusy(night.id)
		try {
			if (accept) {
				await acceptInvite(night.id, user.uid)
				toast.success(`You’re in for ${night.title}`)
				router.push(nightHref(night.id))
			} else {
				await declineInvite(night.id, user.uid)
				toast.success('Invitation declined')
			}
		} catch (err) {
			console.error(err)
			toast.error('Could not answer the invitation. Try again.')
		} finally {
			setBusy(null)
		}
	}

	const section = (title: string, list: Night[]) =>
		list.length > 0 && (
			<section aria-label={title}>
				<Title order={2} mb={4}>
					{title}
				</Title>
				{list.map(n => (
					<NightRow key={n.id} night={n} />
				))}
			</section>
		)

	return (
		<PageShell
			title="Movie nights"
			description="Plan a night in with friends: shortlist movies, vote, pick one and chat about it."
			actions={
				<Button leftIcon={<BsPlus size={18} />} onClick={() => setCreating(true)}>
					Plan a movie night
				</Button>
			}
		>
			<Meta title="Movie nights" />
			<NightFormModal opened={creating} onClose={() => setCreating(false)} />
			{loading ? (
				<Stack>
					<Skeleton h={70} />
					<Skeleton h={70} />
				</Stack>
			) : error ? (
				<EmptyState
					icon={<BsExclamationTriangle />}
					title="Couldn’t load your movie nights"
					body="Check your connection, then reload the page."
					action={
						<Button variant="default" onClick={() => window.location.reload()}>
							Reload
						</Button>
					}
				/>
			) : (
				<Stack spacing={40} maw={760}>
					{invites.length > 0 && (
						<section aria-label="Invitations">
							<Title order={2} mb="sm">
								Invitations
							</Title>
							<Stack spacing="sm">
								{invites.map(n => (
									<Paper key={n.id} p="md" radius="md" style={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
										<Group position="apart" noWrap>
											<div className="min-w-0">
												<Text fw={700} lineClamp={1}>
													{n.title}
												</Text>
												<Text size="sm" color="dimmed">
													{n.hostName} invited you{n.scheduledAt ? ` · ${formatWhen(n.scheduledAt.toDate())}` : ''}
												</Text>
											</div>
											<Group spacing="xs" noWrap>
												<Button size="xs" variant="default" onClick={() => answer(n, false)} disabled={busy === n.id}>
													Decline
												</Button>
												<Button size="xs" onClick={() => answer(n, true)} loading={busy === n.id}>
													Join
												</Button>
											</Group>
										</Group>
									</Paper>
								))}
							</Stack>
						</section>
					)}
					{nights.length === 0 && invites.length === 0 ? (
						<EmptyState
							icon={<BsCalendar2Event />}
							title="No movie nights yet"
							body="Plan one and invite friends by their username. Everyone can suggest movies and vote."
							action={<Button onClick={() => setCreating(true)}>Plan a movie night</Button>}
						/>
					) : (
						<>
							{section('Coming up', groups.upcoming)}
							{section('Still planning', groups.planning)}
							{section('Past', groups.past)}
						</>
					)}
				</Stack>
			)}
		</PageShell>
	)
}
