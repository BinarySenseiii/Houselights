import CollectionCard from '@/components/collections/CollectionCard'
import ActivityItem from '@/components/social/ActivityItem'
import FollowLists from '@/components/social/FollowLists'
import ProfileAchievements from '@/components/achievements/ProfileAchievements'
import ProfileActions from '@/components/social/ProfileActions'
import { useActivityOf } from '@/features/social/hooks'
import { useSocial } from '@/features/social/SocialProvider'
import PosterCard from '@/components/library/PosterCard'
import Meta from '@/components/Seo'
import { Container, EmptyState, Shelf, StatStrip } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { usePublicCollections } from '@/features/collections/hooks'
import { useLibrary } from '@/features/library/LibraryProvider'
import { computeStats, entriesForShelf, formatHours, sortEntries } from '@/features/library/stats'
import { initialsOf } from '@/features/profile/types'
import { useSharpBackdrop } from '@/features/movies/useSharpBackdrop'
import { usePublicLibrary, useProfileByUsername } from '@/features/profile/usePublicProfile'
import PageShell from '@/layout/PageShell'
import { HEADER_HEIGHT } from '@/layout/Navigation/Navigation.styled'
import { Avatar, Badge, Button, Group, Skeleton, Stack, Text, Title } from '@mantine/core'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useMemo } from 'react'
import { BsLock, BsSlashCircle } from 'react-icons/bs'

export default function ProfilePage() {
	const router = useRouter()
	const username = typeof router.query.username === 'string' ? router.query.username : undefined
	const state = useProfileByUsername(username)
	const { user } = useAuth()
	const own = useLibrary()

	const profile = state.status === 'ready' ? state.profile : null
	const isOwner = !!user && profile?.uid === user.uid
	const canSeeLibrary = !!profile && (isOwner || !profile.isPrivate)
	const visitor = usePublicLibrary(profile?.uid, canSeeLibrary && !isOwner)
	const entries = isOwner ? own.entries : visitor.entries
	const libraryLoading = isOwner ? own.loading : visitor.loading

	const stats = useMemo(() => computeStats(entries), [entries])
	const favorites = useMemo(() => sortEntries(entriesForShelf(entries, 'favorites'), 'recent'), [entries])
	const watched = useMemo(
		() =>
			entries
				.filter(e => e.status === 'watched' || e.status === 'rewatch')
				.sort((a, b) => (b.watchedAt?.toMillis() ?? 0) - (a.watchedAt?.toMillis() ?? 0)),
		[entries],
	)
	const watchlist = useMemo(() => sortEntries(entriesForShelf(entries, 'want'), 'recent'), [entries])
	const banner = useSharpBackdrop(favorites[0] ?? watched[0])
	const publicCollections = usePublicCollections(profile?.uid)
	const { blocked } = useSocial()
	const iBlocked = !!profile && blocked.has(profile.uid)
	const activityOf = useMemo(() => (profile ? [profile.uid] : []), [profile])
	const activity = useActivityOf(activityOf, 10)

	if (state.status === 'loading') {
		return (
			<PageShell>
				<Skeleton height={220} radius="md" />
				<Skeleton height={28} mt="xl" width={260} />
			</PageShell>
		)
	}

	if (state.status === 'not-found' || !profile) {
		return (
			<PageShell>
				<Meta title="Profile not found" />
				<EmptyState title="No one goes by that name" body={`There’s no ReelRiot profile at @${username}.`} />
			</PageShell>
		)
	}

	const joined = profile.createdAt?.toDate().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

	return (
		<PageShell bleed>
			<Meta title={`${profile.displayName} (@${profile.username})`} />
			<div className="relative" style={{ height: 300 + HEADER_HEIGHT }}>
				{banner ? (
					<Image src={banner} alt="" fill priority sizes="100vw" className="object-cover" style={{ objectPosition: 'center 30%' }} />
				) : (
					<div className="absolute inset-0" style={{ background: 'linear-gradient(160deg, #262931, #15161A 70%)' }} />
				)}
				<div className="absolute inset-0" style={{ background: 'linear-gradient(to top, var(--rr-page) 0%, rgba(21,22,26,0.45) 55%, rgba(21,22,26,0.6) 100%)' }} />
			</div>

			<Container className="w-full relative" mt={-88}>
				<div className="flex flex-wrap items-end justify-between gap-6">
					<Group spacing="lg" align="flex-end" noWrap>
						<Avatar
							src={profile.photoURL || undefined}
							size={128}
							radius={128}
							imageProps={{ referrerPolicy: 'no-referrer' }}
							styles={{ root: { border: '4px solid var(--rr-page)' } }}
						>
							{initialsOf(profile.displayName)}
						</Avatar>
						<Stack spacing={4} pb={6}>
							<Title order={1} style={{ fontSize: 'clamp(2.25rem, 5vw, 3.5rem)', lineHeight: 0.95 }}>
								{profile.displayName}
							</Title>
							<Text color="dimmed">
								@{profile.username}
								{joined ? `, member since ${joined}` : ''}
							</Text>
							<FollowLists uid={profile.uid} />
						</Stack>
					</Group>
					{!isOwner && <ProfileActions profile={profile} />}
					{isOwner && (
						<Button component={Link} href="/settings" variant="default">
							Edit profile
						</Button>
					)}
				</div>

				{(profile.bio || profile.favoriteGenres.length > 0) && (
					<Stack spacing="sm" mt="lg" maw={640}>
						{profile.bio && <Text className="leading-7">{profile.bio}</Text>}
						{profile.favoriteGenres.length > 0 && (
							<Group spacing={6}>
								{profile.favoriteGenres.map(genre => (
									<Badge key={genre} variant="outline" color="gray" radius="sm">
										{genre}
									</Badge>
								))}
							</Group>
						)}
					</Stack>
				)}

				{iBlocked ? (
					<div className="mt-12">
						<EmptyState
							icon={<BsSlashCircle />}
							title={`You blocked ${profile.displayName}`}
							body="Their lists and activity are hidden. Unblock them to see their profile again."
						/>
					</div>
				) : !canSeeLibrary ? (
					<div className="mt-12">
						<EmptyState icon={<BsLock />} title="This profile is private" body={`${profile.displayName} keeps their lists to themselves.`} />
					</div>
				) : (
					<Stack spacing={44} mt={40} pb={24}>
						<StatStrip
							stats={[
								{ label: 'Watched', value: stats.watched },
								{ label: 'Hours watched', value: formatHours(stats.minutesWatched).replace(' h', '') },
								{ label: 'Favourites', value: stats.favorites },
								{ label: 'On the watchlist', value: stats.watchlist },
							]}
						/>
						<ProfileAchievements uid={profile.uid} entries={entries} isOwner={isOwner} />
						<Shelf
							title="Favourites"
							loading={libraryLoading}
							count={favorites.length}
							empty={<EmptyState compact title="No favourites yet" />}
						>
							{favorites.map(entry => (
								<PosterCard key={entry.movieId} movie={entry} showStatus={false} />
							))}
						</Shelf>
						<Shelf
							title="Recently watched"
							loading={libraryLoading}
							count={watched.length}
							empty={<EmptyState compact title="Nothing watched yet" />}
						>
							{watched.map(entry => (
								<PosterCard key={entry.movieId} movie={entry} showStatus={false} />
							))}
						</Shelf>
						{watchlist.length > 0 && (
							<Shelf title="Watchlist" count={watchlist.length}>
								{watchlist.map(entry => (
									<PosterCard key={entry.movieId} movie={entry} showStatus={false} />
								))}
							</Shelf>
						)}
					</Stack>
				)}

				{!iBlocked && activity.items.length > 0 && (
					<section className="mt-11" aria-labelledby="recent-activity">
						<Title order={3} id="recent-activity" mb={4}>
							Recent activity
						</Title>
						<div>
							{activity.items.slice(0, 8).map(item => (
								<ActivityItem key={item.id} item={item} showActor={false} />
							))}
						</div>
					</section>
				)}

				{/* Public collections were shared on purpose, so they show even when the lists above are private. */}
				{!iBlocked && publicCollections.collections.length > 0 && (
					<div className="mt-11 pb-6">
						<Shelf
							title="Collections"
							count={publicCollections.collections.length}
							seeAllHref={isOwner ? '/collections' : undefined}
							seeAllLabel="Manage"
						>
							{publicCollections.collections.map(c => (
								<CollectionCard key={c.id} collection={c} />
							))}
						</Shelf>
					</div>
				)}
			</Container>
		</PageShell>
	)
}
