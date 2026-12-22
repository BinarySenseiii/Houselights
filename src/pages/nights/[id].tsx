import { getTmdbData } from '@/api/client'
import MovieSearch from '@/components/nights/MovieSearch'
import NightChat from '@/components/nights/NightChat'
import EnableAlertsPrompt from '@/components/nights/EnableAlertsPrompt'
import InviteLink from '@/components/nights/InviteLink'
import NightFormModal from '@/components/nights/NightFormModal'
import Meta from '@/components/Seo'
import WhereToWatch, { WatchProviderRegion } from '@/components/nights/WhereToWatch'
import { EmptyState, SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import {
	Night,
	Pick,
	PickedMovie,
	addPick,
	cancelInvite,
	castVote,
	clearVote,
	deleteNight,
	inviteToNight,
	leaveNight,
	removeMember,
	removePick,
	settlePick,
} from '@/features/nights/firestore'
import { useNight, useNightParts, useProfiles } from '@/features/nights/hooks'
import { useLiveState } from '@/features/nights/live'
import { PICKS_MAX, formatWhen, leaders, phaseOf, pickRandom, tallyVotes } from '@/features/nights/logic'
import { initialsOf } from '@/features/profile/types'
import PageShell from '@/layout/PageShell'
import { ActionIcon, Anchor, Avatar, Button, Group, Menu, Modal, Paper, Stack, Text, TextInput, Title, Tooltip } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import ms from 'ms'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCalendar2Event, BsCameraReels, BsCheck2, BsPersonPlus, BsShuffle, BsThreeDots, BsTrash3, BsTrophy, BsX } from 'react-icons/bs'

const card = { background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }

const People = ({ night, isHost }: { night: Night; isHost: boolean }) => {
	const { user, profile } = useAuth()
	const people = useProfiles([...night.members, ...night.invited])
	const [username, setUsername] = useState('')
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	const invite = async (e: React.FormEvent) => {
		e.preventDefault()
		if (!user || !username.trim()) return
		setBusy(true)
		try {
			const result = await inviteToNight(night, user, profile, username.trim().toLowerCase())
			if (!result.ok) setError(result.error)
			else {
				setUsername('')
				toast.success('Invitation sent')
			}
		} catch (err) {
			console.error(err)
			setError('Could not send the invitation. Try again.')
		} finally {
			setBusy(false)
		}
	}

	const row = (uid: string, pending: boolean) => {
		const p = people.get(uid)
		const name = p?.displayName ?? (uid === night.hostUid ? night.hostName : 'Member')
		return (
			<li key={uid} className="list-none flex items-center gap-3 py-1.5">
				<Avatar src={p?.photoURL || undefined} radius="xl" size={32} imageProps={{ referrerPolicy: 'no-referrer' }}>
					{initialsOf(name)}
				</Avatar>
				<div className="min-w-0 flex-1">
					{p?.username ? (
						<Anchor component={Link} href={`/u/${p.username}`} size="sm" fw={600} color="var(--rr-text)">
							{name}
						</Anchor>
					) : (
						<Text size="sm" fw={600}>
							{name}
						</Text>
					)}
					<Text size="xs" color="dimmed">
						{uid === night.hostUid ? 'Host' : pending ? 'Invited' : 'Going'}
					</Text>
				</div>
				{isHost && uid !== night.hostUid && (
					<Tooltip label={pending ? 'Cancel invitation' : 'Remove from the night'} withArrow>
						<ActionIcon
							variant="subtle"
							aria-label={pending ? `Cancel ${name}’s invitation` : `Remove ${name}`}
							onClick={() => (pending ? cancelInvite(night.id, uid) : removeMember(night.id, uid)).catch(() => toast.error('Could not update. Try again.'))}
						>
							<BsX />
						</ActionIcon>
					</Tooltip>
				)}
			</li>
		)
	}

	return (
		<Paper p="md" radius="md" style={card}>
			<Title order={3} mb="xs">
				Who’s coming
			</Title>
			<ul className="m-0 p-0">
				{night.members.map(uid => row(uid, false))}
				{night.invited.map(uid => row(uid, true))}
			</ul>
			{isHost && (
				<form onSubmit={invite} className="mt-3">
					<Group spacing="xs" align="flex-start" noWrap>
						<TextInput
							className="flex-1"
							placeholder="username"
							aria-label="Invite by username"
							icon={<Text size="sm">@</Text>}
							value={username}
							onChange={e => {
								setUsername(e.currentTarget.value)
								setError(null)
							}}
							error={error}
						/>
						<Button type="submit" variant="default" leftIcon={<BsPersonPlus />} loading={busy} disabled={!username.trim()}>
							Invite
						</Button>
					</Group>
				</form>
			)}
			<InviteLink night={night} isHost={isHost} />
		</Paper>
	)
}

const useMovieProviders = (tmdbId?: string) =>
	useQuery({
		queryKey: ['tmdb/movie/providers', tmdbId],
		queryFn: () => getTmdbData<{ results: Record<string, WatchProviderRegion> }>(`/movie/${tmdbId}/watch/providers`),
		enabled: !!tmdbId,
		staleTime: ms('6h'),
	})

const PickedPanel = ({ night, isHost, onChange }: { night: Night; isHost: boolean; onChange: () => void }) => {
	const picked = night.picked as PickedMovie
	const providers = useMovieProviders(picked.tmdbId)
	const past = phaseOf(night.scheduledAt?.toDate() ?? null) === 'past'
	return (
		<Paper p="md" radius="md" style={card}>
			<div className="flex gap-4">
				<div className="relative shrink-0 w-[96px] aspect-[2/3] overflow-hidden rounded-md" style={{ background: 'var(--rr-raised)' }}>
					{picked.poster && <Image fill src={picked.poster} alt="" sizes="96px" className="object-cover" />}
				</div>
				<Stack spacing={6} className="min-w-0 flex-1">
					<Text size="xs" color="dimmed" fw={600}>
						{past ? 'You watched' : 'Tonight’s movie'}
					</Text>
					<Title order={2} lineClamp={2}>
						{picked.title}
					</Title>
					<Text size="sm" color="dimmed">
						{picked.year ?? ''}
					</Text>
					<Group spacing="xs" mt={4}>
						<Button component={Link} href={`/title/${picked.tmdbId}`} variant="default" size="xs">
							{past ? 'Write a review' : 'Movie details'}
						</Button>
						{isHost && (
							<Button variant="subtle" color="gray" size="xs" onClick={onChange}>
								Change the pick
							</Button>
						)}
					</Group>
				</Stack>
			</div>
			<div className="mt-5">
				<WhereToWatch providers={providers.data?.results} title={picked.title} />
			</div>
		</Paper>
	)
}

const Shortlist = ({ night, picks, votes, isHost }: { night: Night; picks: Pick[]; votes: { uid: string; tmdbId: string }[]; isHost: boolean }) => {
	const { user, profile } = useAuth()
	const counts = useMemo(() => tallyVotes(picks.map(p => p.tmdbId), votes), [picks, votes])
	const top = useMemo(() => leaders(counts), [counts])
	const mine = votes.find(v => v.uid === user?.uid)?.tmdbId ?? null
	const ids = useMemo(() => new Set(picks.map(p => p.tmdbId)), [picks])
	const sorted = useMemo(() => [...picks].sort((a, b) => (counts.get(b.tmdbId) ?? 0) - (counts.get(a.tmdbId) ?? 0)), [picks, counts])

	const settle = async (pick: Pick | null, how: string) => {
		if (!user || !pick) return
		try {
			await settlePick(night, user, profile, { tmdbId: pick.tmdbId, title: pick.title, year: pick.year, poster: pick.poster })
			toast.success(`${how}: ${pick.title}`)
		} catch (err) {
			console.error(err)
			toast.error('Could not set the movie. Try again.')
		}
	}

	const byId = (id: string) => picks.find(p => p.tmdbId === id) ?? null

	return (
		<Paper p="md" radius="md" style={card}>
			<Group position="apart" mb="sm">
				<div>
					<Title order={3}>Shortlist</Title>
					<Text size="sm" color="dimmed">
						Everyone can suggest movies and vote for one.
					</Text>
				</div>
				{isHost && picks.length > 0 && (
					<Group spacing="xs">
						<Button
							size="xs"
							variant="default"
							leftIcon={<BsTrophy />}
							disabled={top.length !== 1}
							title={top.length > 1 ? 'There’s a tie. Pick at random between the leaders.' : top.length === 0 ? 'No votes yet' : undefined}
							onClick={() => settle(byId(top[0]), 'Winner picked')}
						>
							Pick the winner
						</Button>
						<Button
							size="xs"
							variant="default"
							leftIcon={<BsShuffle />}
							onClick={() => settle(byId(pickRandom(top.length ? top : picks.map(p => p.tmdbId)) ?? ''), 'Picked at random')}
						>
							{top.length > 1 ? 'Break the tie at random' : 'Pick at random'}
						</Button>
					</Group>
				)}
			</Group>

			{picks.length < PICKS_MAX && (
				<div className="mb-4">
					<MovieSearch
						disabledIds={ids}
						onPick={movie => user && addPick(night.id, user, profile, movie).then(() => toast.success(`${movie.title} added`)).catch(() => toast.error('Could not add that movie. Try again.'))}
					/>
				</div>
			)}

			{picks.length === 0 ? (
				<Text size="sm" color="dimmed">
					Nothing on the shortlist yet. Search above to suggest the first movie.
				</Text>
			) : (
				<ul className="m-0 p-0">
					{sorted.map(p => {
						const n = counts.get(p.tmdbId) ?? 0
						const chosen = mine === p.tmdbId
						return (
							<li key={p.tmdbId} className="list-none flex items-center gap-3 py-2" style={{ borderTop: '1px solid var(--rr-line)' }}>
								<div className="relative shrink-0 w-[36px] h-[54px] overflow-hidden rounded-sm" style={{ background: 'var(--rr-raised)' }}>
									{p.poster && <Image fill src={p.poster} alt="" sizes="36px" className="object-cover" />}
								</div>
								<div className="min-w-0 flex-1">
									<Anchor component={Link} href={`/title/${p.tmdbId}`} size="sm" fw={600} color="var(--rr-text)" lineClamp={1}>
										{p.title}
									</Anchor>
									<Text size="xs" color="dimmed">
										{[p.year, `suggested by ${p.addedBy === user?.uid ? 'you' : p.addedByName}`].filter(Boolean).join(' · ')}
									</Text>
								</div>
								<Text size="sm" fw={700} className="shrink-0 w-14 text-right" aria-label={`${n} ${n === 1 ? 'vote' : 'votes'}`}>
									{n} {n === 1 ? 'vote' : 'votes'}
								</Text>
								<Button
									size="xs"
									variant={chosen ? 'filled' : 'default'}
									color={chosen ? 'gray' : undefined}
									leftIcon={chosen ? <BsCheck2 /> : undefined}
									aria-pressed={chosen}
									onClick={() =>
										user &&
										(chosen ? clearVote(night.id, user.uid) : castVote(night.id, user.uid, p.tmdbId)).catch(() => toast.error('Could not save your vote. Try again.'))
									}
								>
									{chosen ? 'Voted' : 'Vote'}
								</Button>
								{(isHost || p.addedBy === user?.uid) && (
									<Tooltip label="Remove from the shortlist" withArrow>
										<ActionIcon variant="subtle" aria-label={`Remove ${p.title}`} onClick={() => removePick(night.id, p.tmdbId).catch(() => toast.error('Could not remove it. Try again.'))}>
											<BsX />
										</ActionIcon>
									</Tooltip>
								)}
							</li>
						)
					})}
				</ul>
			)}
		</Paper>
	)
}

export default function NightPage() {
	const router = useRouter()
	const id = typeof router.query.id === 'string' ? router.query.id : undefined
	const { user, profile, loading: authLoading } = useAuth()
	const state = useNight(user ? id : undefined)
	const night = state.status === 'ready' ? state.night : null
	const isMember = !!night && !!user && night.members.includes(user.uid)
	const isInvited = !!night && !!user && night.invited.includes(user.uid)
	const isHost = !!night && night.hostUid === user?.uid
	const parts = useNightParts(id, isMember)
	const live = useLiveState(id, isMember)
	// Votes from people no longer in the night don't count.
	const votes = useMemo(() => (night ? parts.votes.filter(v => night.members.includes(v.uid)) : []), [parts.votes, night])
	const [editing, setEditing] = useState(false)
	const [confirmingDelete, setConfirmingDelete] = useState(false)
	// Set while deleting or leaving, so the page doesn't flash "not available" on its way back to the list.
	const [departing, setDeparting] = useState(false)
	const [deleting, setDeleting] = useState(false)
	const [changingPick, setChangingPick] = useState(false)

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Movie night" />
				<SignInPrompt title="Movie night" body="Sign in to see this movie night. Only the people invited can open it." />
			</PageShell>
		)
	}

	if (state.status === 'missing') {
		if (departing) return <PageShell>{null}</PageShell>
		return (
			<PageShell>
				<Meta title="Movie night" />
				<EmptyState
					icon={<BsCalendar2Event />}
					title="This movie night isn’t available"
					body="It may have been deleted, or you haven’t been invited."
					action={<Button component={Link} href="/nights">Your movie nights</Button>}
				/>
			</PageShell>
		)
	}

	if (!night) return <PageShell>{null}</PageShell>

	const when = night.scheduledAt?.toDate() ?? null
	const remove = async () => {
		setDeleting(true)
		setDeparting(true)
		try {
			await deleteNight(night.id, night.inviteCode)
			toast.success('Movie night deleted')
			router.push('/nights')
		} catch (err) {
			console.error(err)
			setDeparting(false)
			toast.error('Could not delete the movie night. Try again.')
		} finally {
			setDeleting(false)
			setConfirmingDelete(false)
		}
	}
	const leave = async () => {
		if (!user) return
		setDeparting(true)
		try {
			await leaveNight(night.id, user.uid)
			toast.success('You left the movie night')
			router.push('/nights')
		} catch (err) {
			console.error(err)
			setDeparting(false)
			toast.error('Could not leave. Try again.')
		}
	}

	return (
		<PageShell>
			<Meta title={night.title} />
			<NightFormModal opened={editing} onClose={() => setEditing(false)} night={night} />
			<Modal opened={confirmingDelete} onClose={() => !deleting && setConfirmingDelete(false)} title="Delete this movie night?" centered size="sm">
				<Text size="sm">
					“{night.title}” will be deleted for everyone, with its shortlist, votes, chat and screening room. This can’t be undone.
				</Text>
				<Group position="right" mt="lg">
					<Button variant="default" onClick={() => setConfirmingDelete(false)} disabled={deleting}>
						Keep it
					</Button>
					<Button color="red" onClick={remove} loading={deleting}>
						Delete movie night
					</Button>
				</Group>
			</Modal>
			<Anchor component={Link} href="/nights" size="sm" color="dimmed">
				← Movie nights
			</Anchor>
			<div className="flex flex-wrap items-start justify-between gap-4 mt-2 mb-8">
				<div className="min-w-0">
					<Title order={1}>{night.title}</Title>
					<Text color="dimmed" mt={4}>
						{when ? formatWhen(when) : 'No date yet'} · Hosted by {isHost ? 'you' : night.hostName}
					</Text>
					{night.description && (
						<Text mt="sm" maw={640} className="whitespace-pre-line leading-7">
							{night.description}
						</Text>
					)}
				</div>
				{isMember && (
					<Menu position="bottom-end" withinPortal>
						<Menu.Target>
							<ActionIcon variant="default" size={36} aria-label="Movie night options">
								<BsThreeDots />
							</ActionIcon>
						</Menu.Target>
						<Menu.Dropdown>
							{isHost ? (
								<>
									<Menu.Item onClick={() => setEditing(true)}>Edit name, date and details</Menu.Item>
									<Menu.Item color="red" icon={<BsTrash3 size={14} />} onClick={() => setConfirmingDelete(true)}>
										Delete movie night
									</Menu.Item>
								</>
							) : (
								<Menu.Item color="red" onClick={leave}>
									Leave movie night
								</Menu.Item>
							)}
						</Menu.Dropdown>
					</Menu>
				)}
			</div>

			{isMember && <EnableAlertsPrompt />}
			{isMember && (
				<Paper p="md" radius="md" mb="lg" style={card}>
					<Group position="apart">
						<div className="min-w-0">
							<Text fw={700}>{live.state.source ? `Now showing: ${live.state.source.title}` : 'Watch together'}</Text>
							<Text size="sm" color="dimmed">
								{live.state.source
									? 'The screening room is open. Join to watch in sync and chat.'
									: isHost
									? 'Open the screening room to watch in sync: a video link, a YouTube video, or the night’s movie on everyone’s own streaming service.'
									: 'When the host starts a screening, you’ll watch it here in sync with everyone.'}
							</Text>
						</div>
						<Button component={Link} href={`/nights/${night.id}/watch`} leftIcon={<BsCameraReels />} variant={live.state.source ? 'filled' : 'default'}>
							{live.state.source ? 'Join the screening' : 'Open the screening room'}
						</Button>
					</Group>
				</Paper>
			)}
			{isInvited ? (
				<Paper p="lg" radius="md" style={card} maw={560}>
					<Text fw={700}>{night.hostName} invited you</Text>
					<Text size="sm" color="dimmed" mt={4}>
						Join to see the shortlist, vote and chat. Everyone in the night will see your name.
					</Text>
					<Button component={Link} href="/nights" mt="md">
						Answer the invitation
					</Button>
				</Paper>
			) : (
				<div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
					<Stack spacing="lg">
						{night.picked && !changingPick ? (
							<PickedPanel night={night} isHost={isHost} onChange={() => setChangingPick(true)} />
						) : null}
						{(!night.picked || changingPick) && (
							<>
								{changingPick && (
									<Group spacing="xs">
										<Button size="xs" variant="default" onClick={() => setChangingPick(false)}>
											Keep {night.picked?.title}
										</Button>
										<Button
											size="xs"
											variant="subtle"
											color="gray"
											onClick={async () => {
												if (!user) return
												await settlePick(night, user, profile, null)
												setChangingPick(false)
											}}
										>
											Clear the pick
										</Button>
									</Group>
								)}
								<Shortlist night={night} picks={parts.picks} votes={votes} isHost={isHost} />
							</>
						)}
						{night.picked && !changingPick && <Shortlist night={night} picks={parts.picks} votes={votes} isHost={false} />}
					</Stack>
					<Stack spacing="lg">
						<People night={night} isHost={isHost} />
						<NightChat night={night} messages={parts.messages} />
					</Stack>
				</div>
			)}
		</PageShell>
	)
}
