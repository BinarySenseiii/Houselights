import { useCommunityRating, useMovieReviews } from '@/features/reviews/useMovieReviews'
import { Text } from '@mantine/core'
import React from 'react'
import { BsStarFill } from 'react-icons/bs'

interface Cell {
	source: string
	value: number | null
	detail?: string
}

/** IMDb, TMDB and ReelRiot community ratings side by side, each out of 10. */
const MovieRatings = ({ movieId, imdb, tmdb }: { movieId: string; imdb?: number | null; tmdb?: number | null }) => {
	const { reviews } = useMovieReviews(movieId)
	const community = useCommunityRating(movieId, reviews)

	const cells: Cell[] = [
		...(imdb ? [{ source: 'IMDb', value: imdb }] : []),
		...(tmdb ? [{ source: 'TMDB', value: Math.round(tmdb * 10) / 10 }] : []),
		{
			source: 'ReelRiot',
			value: community.average,
			detail: community.count ? `${community.count} ${community.count === 1 ? 'rating' : 'ratings'}` : 'No ratings yet',
		},
	]

	return (
		<dl className="rr-stat-strip m-0" aria-label="Ratings">
			{cells.map(cell => (
				<div key={cell.source} className="rr-stat">
					<dt>
						<Text size="xs" color="dimmed">
							{cell.source}
						</Text>
					</dt>
					<dd className="m-0 flex items-baseline gap-1.5">
						<BsStarFill size={13} color={cell.value ? 'var(--rr-amber)' : 'var(--rr-line)'} aria-hidden />
						<span className="rr-display" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>
							{cell.value ? cell.value.toFixed(1) : '–'}
						</span>
						{cell.value ? (
							<Text component="span" size="xs" color="dimmed">
								/ 10
							</Text>
						) : null}
					</dd>
					{cell.detail && (
						<Text size="xs" color="dimmed" mt={2}>
							{cell.detail}
						</Text>
					)}
				</div>
			))}
		</dl>
	)
}

export default MovieRatings
