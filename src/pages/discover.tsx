import ActiveFilters from '@/components/discover/ActiveFilters'
import FilterPanel from '@/components/discover/FilterPanel'
import Roulette from '@/components/discover/Roulette'
import TmdbShelfItems from '@/components/library/TmdbShelfItems'
import Meta from '@/components/Seo'
import { EmptyState, Shelf } from '@/components/ui'
import { useDiscover, useDiscoverRow } from '@/features/discover/api'
import {
	DiscoverFilters,
	EMPTY_FILTERS,
	SORTS,
	countActive,
	filtersToQuery,
	hasFilters,
	parseFilters,
} from '@/features/discover/filters'
import { CURATED, DECADES, MOODS, Preset, presetFor } from '@/features/discover/presets'
import PageShell from '@/layout/PageShell'
import { AspectRatio, Button, Drawer, Group, ScrollArea, Select, Skeleton, Stack, Text, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { BsChatSquareText, BsCompass, BsSliders } from 'react-icons/bs'

const presetHref = (p: Preset) => ({ pathname: '/discover', query: filtersToQuery(p.filters) })

const CuratedShelf = ({ preset }: { preset: Preset }) => {
	const row = useDiscoverRow(preset.filters)
	return (
		<Shelf
			title={preset.title}
			description={preset.description}
			seeAllHref={`/discover?${new URLSearchParams(filtersToQuery(preset.filters)).toString()}`}
			loading={row.isLoading}
			count={row.data?.length ?? 0}
			empty={<EmptyState compact title="Nothing to show right now" />}
		>
			{row.data && <TmdbShelfItems items={row.data.slice(0, 20)} />}
		</Shelf>
	)
}

const ChipRow = ({ title, presets }: { title: string; presets: Preset[] }) => (
	<section aria-label={title}>
		<Title order={3} mb="sm">
			{title}
		</Title>
		<div className="flex flex-wrap gap-2">
			{presets.map(p => (
				<Link
					key={p.id}
					href={presetHref(p)}
					className="no-underline rounded-full px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--rr-raised)]"
					style={{ border: '1px solid var(--rr-line)', color: 'var(--rr-text)' }}
				>
					{p.title}
				</Link>
			))}
		</div>
	</section>
)

const Landing = () => (
	<Stack spacing={44}>
		<ChipRow title="By mood" presets={MOODS} />
		<ChipRow title="By decade" presets={DECADES} />
		{CURATED.map(p => (
			<CuratedShelf key={p.id} preset={p} />
		))}
	</Stack>
)

const Results = ({ filters, onChange }: { filters: DiscoverFilters; onChange: (f: DiscoverFilters) => void }) => {
	const query = useDiscover(filters)
	const items = useMemo(() => query.data?.pages.flatMap(p => p.results) ?? [], [query.data])
	const total = query.data?.pages[0]?.total_results ?? 0

	return (
		<div>
			<Group position="apart" mb="md" align="flex-end">
				<Text color="dimmed" size="sm" aria-live="polite">
					{query.isLoading ? 'Searching…' : `${total.toLocaleString()} ${total === 1 ? 'movie' : 'movies'}`}
				</Text>
				<Select
					aria-label="Sort by"
					size="sm"
					w={200}
					value={filters.sort}
					onChange={value => value && onChange({ ...filters, sort: value as DiscoverFilters['sort'] })}
					data={SORTS.map(s => ({ value: s.value, label: s.label }))}
				/>
			</Group>
			<ActiveFilters filters={filters} onChange={onChange} />
			{query.isLoading ? (
				<div className="rr-poster-grid">
					{Array.from({ length: 12 }).map((_, i) => (
						<AspectRatio key={i} ratio={2 / 3}>
							<Skeleton radius="sm" />
						</AspectRatio>
					))}
				</div>
			) : query.isError ? (
				<EmptyState
					title="Couldn’t load movies"
					body="The movie catalogue didn’t answer. Check your connection and try again."
					action={<Button onClick={() => query.refetch()}>Try again</Button>}
				/>
			) : items.length ? (
				<>
					<div className="rr-poster-grid">
						<TmdbShelfItems items={items.filter(i => i.poster_path)} />
					</div>
					{query.hasNextPage && (
						<Group position="center" mt={36}>
							<Button variant="default" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>
								Load more
							</Button>
						</Group>
					)}
				</>
			) : (
				<EmptyState
					icon={<BsCompass />}
					title="No movies match all of these"
					body="Remove a filter or two to widen the search."
					action={
						<Button variant="default" onClick={() => onChange(EMPTY_FILTERS)}>
							Clear filters
						</Button>
					}
				/>
			)}
		</div>
	)
}

export default function DiscoverPage() {
	const router = useRouter()
	const [drawer, { open, close }] = useDisclosure(false)
	const filters = useMemo(() => parseFilters(router.query), [router.query])
	const active = countActive(filters)
	const showResults = hasFilters(filters)
	const preset = presetFor(filters)
	// Filters come from the URL, which the server can't see for a static page. Rendering the results only
	// after mounting keeps the server HTML and the first browser render identical.
	const [mounted, setMounted] = useState(false)
	useEffect(() => setMounted(true), [])
	const ready = mounted && router.isReady

	const setFilters = useCallback(
		(next: DiscoverFilters) =>
			router.replace({ pathname: '/discover', query: filtersToQuery(next) }, undefined, { shallow: true, scroll: false }),
		[router],
	)

	const title = ready && preset ? preset.title : 'Discover'
	const description = ready && preset
		? preset.description
		: 'Every movie on TMDB, filtered your way. Filters stay in the address, so you can share a search.'

	return (
		<PageShell
			title={title}
			description={description}
			actions={
				<Group spacing="xs">
					<Button component={Link} href="/assistant" variant="default" leftIcon={<BsChatSquareText size={14} />}>
						Describe what you want
					</Button>
					<Button
						variant="default"
						leftIcon={<BsSliders size={14} />}
						onClick={open}
						className="lg:hidden"
						aria-label={active ? `Filters, ${active} active` : 'Filters'}
					>
						Filters{active ? ` (${active})` : ''}
					</Button>
				</Group>
			}
		>
			<Meta title={title} />
			<div className="grid gap-10 lg:grid-cols-[280px_1fr]">
				<aside aria-label="Filters" className="hidden lg:block">
					<div className="sticky" style={{ top: 96 }}>
						<ScrollArea.Autosize mah="calc(100vh - 120px)" offsetScrollbars>
							<FilterPanel filters={filters} onChange={setFilters} />
						</ScrollArea.Autosize>
					</div>
				</aside>

				<div className="min-w-0">
					<div className="mb-10">
						<Roulette filters={filters} />
					</div>
					{!ready ? null : showResults ? (
						<>
							{preset && (
								<Button component={Link} href="/discover" variant="subtle" color="gray" size="xs" mb="sm" ml={-10}>
									← All of Discover
								</Button>
							)}
							<Results filters={filters} onChange={setFilters} />
						</>
					) : (
						<Landing />
					)}
				</div>
			</div>

			<Drawer opened={drawer} onClose={close} title="Filters" position="right" size="min(100%, 380px)" padding="lg">
				<FilterPanel filters={filters} onChange={setFilters} />
				<Button fullWidth mt="xl" onClick={close}>
					Show results
				</Button>
			</Drawer>
		</PageShell>
	)
}
