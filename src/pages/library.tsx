import PosterCard from '@/components/library/PosterCard'
import Meta from '@/components/Seo'
import { EmptyState, SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLibrary } from '@/features/library/LibraryProvider'
import { LibrarySort, entriesForShelf, sortEntries } from '@/features/library/stats'
import { LibraryShelf, STATUS_LABELS } from '@/features/library/types'
import PageShell from '@/layout/PageShell'
import { AspectRatio, Button, Group, ScrollArea, SegmentedControl, Select, Skeleton } from '@mantine/core'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useMemo } from 'react'
import { BsCollectionPlay } from 'react-icons/bs'

const SHELVES: { value: LibraryShelf; label: string; empty: string }[] = [
	{ value: 'want', label: STATUS_LABELS.want, empty: 'Use the bookmark on any poster to save a movie for later.' },
	{ value: 'watching', label: STATUS_LABELS.watching, empty: 'Mark a movie as Watching from its page while you’re in the middle of it.' },
	{ value: 'watched', label: STATUS_LABELS.watched, empty: 'Use the tick on a poster once you’ve seen a movie.' },
	{ value: 'rewatch', label: STATUS_LABELS.rewatch, empty: 'Choose “Plan to rewatch” on a movie’s page to line it up again.' },
	{ value: 'favorites', label: 'Favourites', empty: 'Tap the heart on a movie you love.' },
]

const SORTS: { value: LibrarySort; label: string }[] = [
	{ value: 'recent', label: 'Recently updated' },
	{ value: 'title', label: 'Title A–Z' },
	{ value: 'year', label: 'Release year' },
	{ value: 'rating', label: 'Rating' },
]

const isShelf = (value: unknown): value is LibraryShelf => SHELVES.some(s => s.value === value)
const isSort = (value: unknown): value is LibrarySort => SORTS.some(s => s.value === value)

export default function LibraryPage() {
	const router = useRouter()
	const { user, loading: authLoading } = useAuth()
	const { entries, loading } = useLibrary()

	// Shelf and sort live in the URL, so a refresh or a shared link keeps them.
	const shelf: LibraryShelf = isShelf(router.query.shelf) ? router.query.shelf : 'want'
	const sort: LibrarySort = isSort(router.query.sort) ? router.query.sort : 'recent'
	const setQuery = (next: Record<string, string>) =>
		router.replace({ pathname: '/library', query: { ...router.query, ...next } }, undefined, { shallow: true, scroll: false })

	const counts = useMemo(
		() => Object.fromEntries(SHELVES.map(s => [s.value, entriesForShelf(entries, s.value).length])) as Record<LibraryShelf, number>,
		[entries],
	)
	const visible = useMemo(() => sortEntries(entriesForShelf(entries, shelf), sort), [entries, shelf, sort])
	const current = SHELVES.find(s => s.value === shelf)!

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Library" />
				<SignInPrompt title="Your library" body="Sign in to keep track of what you want to watch, what you’re watching and what you’ve seen." />
			</PageShell>
		)
	}

	return (
		<PageShell
			title="Library"
			description={`${entries.length} ${entries.length === 1 ? 'movie' : 'movies'} across your lists.`}
			actions={
				<Select
					aria-label="Sort by"
					data={SORTS}
					value={sort}
					onChange={value => value && setQuery({ sort: value })}
					w={190}
					size="sm"
				/>
			}
		>
			<Meta title="Library" />
			<ScrollArea type="never" mb="xl">
				<SegmentedControl
					value={shelf}
					onChange={value => setQuery({ shelf: value })}
					data={SHELVES.map(s => ({ value: s.value, label: `${s.label}  ${counts[s.value] ?? 0}` }))}
					styles={{ root: { background: 'var(--rr-surface)' }, label: { paddingInline: 14, whiteSpace: 'nowrap' } }}
				/>
			</ScrollArea>

			{loading || authLoading ? (
				<div className="rr-poster-grid">
					{Array.from({ length: 12 }).map((_, i) => (
						<AspectRatio key={i} ratio={2 / 3}>
							<Skeleton radius="sm" />
						</AspectRatio>
					))}
				</div>
			) : visible.length === 0 ? (
				<EmptyState
					icon={<BsCollectionPlay />}
					title={`Nothing in ${current.label} yet`}
					body={current.empty}
					action={
						<Group spacing="xs">
							<Button component={Link} href="/browse" size="xs">
								Browse movies
							</Button>
						</Group>
					}
				/>
			) : (
				<div className="rr-poster-grid">
					{visible.map(entry => (
						<PosterCard key={entry.movieId} movie={entry} showStatus={shelf === 'favorites'} />
					))}
				</div>
			)}
		</PageShell>
	)
}
