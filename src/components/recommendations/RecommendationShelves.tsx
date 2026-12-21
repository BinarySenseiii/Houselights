import TmdbShelfItems from '@/components/library/TmdbShelfItems'
import { Shelf } from '@/components/ui'
import { useDiscoverRow, useRecommendations } from '@/features/discover/api'
import { filtersToQuery, withFilters } from '@/features/discover/filters'
import { LibraryEntry } from '@/features/library/types'
import { excludeListed, latestFavourite, latestWatched, rankByQuality, tasteGenres } from '@/features/recommendations/seeds'
import { movieHref } from '@/features/movies/snapshot'
import React, { useMemo } from 'react'

const MIN_ITEMS = 4

const BecauseShelf = ({ label, seed, entries }: { label: string; seed: LibraryEntry; entries: LibraryEntry[] }) => {
	const recs = useRecommendations(seed.movieId)
	const items = useMemo(
		() => rankByQuality(excludeListed((recs.data ?? []).filter(r => r.poster_path), entries)).slice(0, 20),
		[recs.data, entries],
	)
	if (!recs.isLoading && items.length < MIN_ITEMS) return null
	return (
		<Shelf
			title={`${label} ${seed.title}`}
			description="What people who loved it went on to watch."
			seeAllHref={movieHref(seed)}
			seeAllLabel="Open movie"
			loading={recs.isLoading}
			count={items.length}
		>
			<TmdbShelfItems items={items} />
		</Shelf>
	)
}

const NextFavourite = ({ entries }: { entries: LibraryEntry[] }) => {
	const genres = useMemo(() => tasteGenres(entries), [entries])
	const filters = useMemo(
		() => withFilters({ genres, genreMode: 'all', minRating: 7.2, minVotes: 800, sort: 'popularity.desc' }),
		[genres],
	)
	const row = useDiscoverRow(filters, genres.length > 0)
	const items = useMemo(() => excludeListed(row.data ?? [], entries).slice(0, 20), [row.data, entries])
	if (!genres.length || (!row.isLoading && items.length < MIN_ITEMS)) return null
	return (
		<Shelf
			title="Your next favourite"
			description="Well-loved films in the genres you watch and favourite most."
			seeAllHref={`/discover?${new URLSearchParams(filtersToQuery(filters)).toString()}`}
			loading={row.isLoading}
			count={items.length}
		>
			<TmdbShelfItems items={items} />
		</Shelf>
	)
}

/** Personal rows for the dashboard. Each appears only once the library gives it something to go on. */
const RecommendationShelves = ({ entries }: { entries: LibraryEntry[] }) => {
	const watched = latestWatched(entries)
	const liked = latestFavourite(entries, watched?.movieId)
	return (
		<>
			{watched && <BecauseShelf label="Because you watched" seed={watched} entries={entries} />}
			{liked && <BecauseShelf label="Because you liked" seed={liked} entries={entries} />}
			<NextFavourite entries={entries} />
		</>
	)
}

export default RecommendationShelves
