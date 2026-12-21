import { useTrendingMovies, useUpcomingMovies } from '@/api/hooks/useTmdbLists'
import { getBackdropImage } from '@/api/config'
import PosterCard from '@/components/library/PosterCard'
import RecommendationShelves from '@/components/recommendations/RecommendationShelves'
import TmdbShelfItems from '@/components/library/TmdbShelfItems'
import Meta from '@/components/Seo'
import { Container, EmptyState, Shelf, SignInPrompt, StatStrip } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLibrary } from '@/features/library/LibraryProvider'
import { computeStats, entriesForShelf, formatHours, sortEntries } from '@/features/library/stats'
import { useRecentViews } from '@/features/library/useRecentViews'
import { movieHref } from '@/features/movies/snapshot'
import { useSharpBackdrop } from '@/features/movies/useSharpBackdrop'
import PageShell from '@/layout/PageShell'
import { HEADER_HEIGHT } from '@/layout/Navigation/Navigation.styled'
import { Button, Skeleton, Stack, Text, Title } from '@mantine/core'
import Image from 'next/image'
import Link from 'next/link'
import React, { useMemo } from 'react'
import { BsBookmark, BsClockHistory, BsHeart } from 'react-icons/bs'

const greeting = () => {
	const hour = new Date().getHours()
	if (hour < 5) return 'Up late'
	if (hour < 12) return 'Good morning'
	if (hour < 18) return 'Good afternoon'
	return 'Good evening'
}

const BrowseButton = () => (
	<Button component={Link} href="/browse" variant="default" size="xs">
		Browse movies
	</Button>
)

export default function DashboardPage() {
	const { user, profile, loading: authLoading } = useAuth()
	const { entries, loading: libraryLoading } = useLibrary()
	const { views, loading: viewsLoading } = useRecentViews(user?.uid)
	const trending = useTrendingMovies()
	const upcoming = useUpcomingMovies()

	const stats = useMemo(() => computeStats(entries), [entries])
	const watchlist = useMemo(() => sortEntries(entriesForShelf(entries, 'want'), 'recent'), [entries])
	const watching = useMemo(() => sortEntries(entriesForShelf(entries, 'watching'), 'recent'), [entries])
	const favorites = useMemo(() => sortEntries(entriesForShelf(entries, 'favorites'), 'recent'), [entries])
	const recentlyWatched = useMemo(
		() =>
			entries
				.filter(e => e.status === 'watched' || e.status === 'rewatch')
				.sort((a, b) => (b.watchedAt?.toMillis() ?? 0) - (a.watchedAt?.toMillis() ?? 0)),
		[entries],
	)

	const lastViewed = views[0]
	const heroMovie = lastViewed ?? watching[0] ?? watchlist[0]
	const sharpBackdrop = useSharpBackdrop(heroMovie)
	const heroBackdrop = sharpBackdrop || getBackdropImage(trending.data?.[0]?.backdrop_path) || ''
	const rawName = (profile?.displayName || user?.displayName || '').split(' ')[0]
	const firstName = rawName ? rawName[0].toUpperCase() + rawName.slice(1) : ''

	if (authLoading) {
		return (
			<PageShell>
				<Skeleton height={320} radius="md" />
			</PageShell>
		)
	}

	if (!user) {
		return (
			<PageShell>
				<Meta title="Dashboard" />
				<SignInPrompt
					title="Your movies, in one place"
					body="Sign in to keep a watchlist, mark what you’ve watched and pick up where you left off."
				/>
				<Shelf title="Trending this week" loading={trending.isLoading} count={trending.data?.length}>
					<TmdbShelfItems items={trending.data ?? []} />
				</Shelf>
			</PageShell>
		)
	}

	return (
		<PageShell bleed>
			<Meta title="Dashboard" />
			<section className="relative" style={{ minHeight: 'min(68vh, 620px)' }} aria-label="Welcome">
				{heroBackdrop && (
					<Image src={heroBackdrop} alt="" fill priority sizes="100vw" className="object-cover" style={{ objectPosition: 'center 25%' }} />
				)}
				<div
					className="absolute inset-0"
					style={{
						background:
							'linear-gradient(to top, var(--rr-page) 2%, rgba(21,22,26,0.82) 38%, rgba(21,22,26,0.35) 70%, rgba(21,22,26,0.55) 100%), linear-gradient(to right, rgba(21,22,26,0.85) 0%, rgba(21,22,26,0) 65%)',
					}}
				/>
				<Container className="relative w-full">
					<Stack spacing="lg" justify="flex-end" style={{ minHeight: 'min(68vh, 620px)', paddingTop: HEADER_HEIGHT + 32, paddingBottom: 40 }}>
						<Title order={1} style={{ fontSize: 'clamp(2.75rem, 7vw, 5.5rem)', lineHeight: 0.92 }}>
							{greeting()}
							{firstName ? `, ${firstName}` : ''}
						</Title>
						{lastViewed ? (
							<div className="flex flex-wrap items-center gap-3">
								<Text color="dimmed">Last opened</Text>
								<Button component={Link} href={movieHref(lastViewed)} variant="white" color="dark" size="sm">
									{lastViewed.title}
								</Button>
							</div>
						) : (
							<Text color="dimmed" maw={520}>
								Open any movie and it shows up here, so you can pick up where you left off.
							</Text>
						)}
						<StatStrip
							stats={[
								{ label: 'Watched', value: stats.watched },
								{ label: 'On your watchlist', value: stats.watchlist },
								{ label: 'Favourites', value: stats.favorites },
								{ label: 'Hours watched', value: formatHours(stats.minutesWatched).replace(' h', '') },
								...(stats.topGenre ? [{ label: 'Top genre', value: stats.topGenre }] : []),
							]}
						/>
					</Stack>
				</Container>
			</section>

			<Container className="w-full">
				<Stack spacing={44} mt={8}>
					<Shelf
						title="Continue exploring"
						description="Movies you opened recently"
						loading={viewsLoading}
						count={views.length}
						empty={<EmptyState compact icon={<BsClockHistory />} title="Nothing opened yet" body="Movies you open will appear here." action={<BrowseButton />} />}
					>
						{views.map(view => (
							<PosterCard key={view.movieId} movie={view} />
						))}
					</Shelf>

					<Shelf
						title="Your watchlist"
						seeAllHref="/library?shelf=want"
						loading={libraryLoading}
						count={watchlist.length}
						empty={<EmptyState compact icon={<BsBookmark />} title="Your watchlist is empty" body="Use the bookmark on any poster to save a movie for later." action={<BrowseButton />} />}
					>
						{watchlist.map(entry => (
							<PosterCard key={entry.movieId} movie={entry} showStatus={false} />
						))}
					</Shelf>

					{watching.length > 0 && (
						<Shelf title="Watching now" seeAllHref="/library?shelf=watching" count={watching.length}>
							{watching.map(entry => (
								<PosterCard key={entry.movieId} movie={entry} showStatus={false} />
							))}
						</Shelf>
					)}

					<Shelf
						title="Favourites"
						seeAllHref="/library?shelf=favorites"
						loading={libraryLoading}
						count={favorites.length}
						empty={<EmptyState compact icon={<BsHeart />} title="No favourites yet" body="Tap the heart on a movie you love." />}
					>
						{favorites.map(entry => (
							<PosterCard key={entry.movieId} movie={entry} />
						))}
					</Shelf>

					{recentlyWatched.length > 0 && (
						<Shelf title="Recently watched" seeAllHref="/library?shelf=watched" count={recentlyWatched.length}>
							{recentlyWatched.map(entry => (
								<PosterCard key={entry.movieId} movie={entry} showStatus={false} />
							))}
						</Shelf>
					)}

					{!libraryLoading && <RecommendationShelves entries={entries} />}

					<Shelf title="Trending this week" loading={trending.isLoading} count={trending.data?.length}>
						<TmdbShelfItems items={trending.data ?? []} />
					</Shelf>

					<Shelf title="Coming soon" loading={upcoming.isLoading} count={upcoming.data?.length}>
						<TmdbShelfItems items={upcoming.data ?? []} showRelease />
					</Shelf>
				</Stack>
			</Container>
		</PageShell>
	)
}
