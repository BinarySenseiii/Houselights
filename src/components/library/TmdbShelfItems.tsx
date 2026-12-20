import { snapshotFromTmdb, tmdbTitleHref } from '@/features/movies/snapshot'
import { ITmdbListItem } from '@/types/movie-types'
import React from 'react'
import PosterCard from './PosterCard'

const releaseLabel = (date?: string) => {
	if (!date) return undefined
	const d = new Date(`${date}T00:00:00`)
	return Number.isNaN(d.getTime()) ? undefined : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Posters for TMDB list items, which link through /title/{id} to the movie page. */
const TmdbShelfItems = ({ items, showRelease = false }: { items: ITmdbListItem[]; showRelease?: boolean }) => (
	<>
		{items.map(item => (
			<PosterCard
				key={item.id}
				movie={snapshotFromTmdb(item, `tmdb-${item.id}`)}
				href={tmdbTitleHref(item.id)}
				caption={showRelease ? releaseLabel(item.release_date) : undefined}
				showActions={false}
				showStatus={false}
			/>
		))}
	</>
)

export default TmdbShelfItems
