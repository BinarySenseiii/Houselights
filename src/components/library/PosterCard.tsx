import { useLibrary } from '@/features/library/LibraryProvider'
import { STATUS_LABELS } from '@/features/library/types'
import { MovieSnapshot, movieHref } from '@/features/movies/snapshot'
import { AspectRatio, Group, Text } from '@mantine/core'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import noPoster from '@/assets/images/no-poster.webp'
import RatingBadge from '../ui/RatingBadge'
import LibraryQuickActions from './LibraryQuickActions'

interface PosterCardProps {
	movie: MovieSnapshot
	/** Defaults to the movie page. TMDB-only items pass /title/{tmdbId}. */
	href?: string
	/** Replaces the year under the title, e.g. a release date for upcoming movies. */
	caption?: string
	showActions?: boolean
	showStatus?: boolean
	priority?: boolean
	/** Poster only, for small thumbnails with their own caption beside them. */
	hideMeta?: boolean
}

const PosterCard = ({
	movie,
	href,
	caption,
	showActions = true,
	showStatus = true,
	priority,
	hideMeta = false,
}: PosterCardProps) => {
	const { byId } = useLibrary()
	const [src, setSrc] = useState(movie.poster || noPoster)
	const entry = byId.get(movie.movieId)
	const status = showStatus && entry?.status ? STATUS_LABELS[entry.status] : null

	return (
		<div className="rr-poster relative min-w-0">
			<Link href={href ?? movieHref(movie)} className="no-underline block group" aria-label={`${movie.title}${movie.year ? ` (${movie.year})` : ''}`}>
				<AspectRatio ratio={2 / 3}>
					<div className="relative overflow-hidden rounded-md" style={{ background: 'var(--rr-surface)' }}>
						<Image
							fill
							src={src}
							alt=""
							sizes="(max-width: 640px) 40vw, 180px"
							className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
							onError={() => setSrc(noPoster)}
							priority={priority}
						/>
						<div
							className="absolute inset-0 rounded-md pointer-events-none"
							style={{ boxShadow: 'inset 0 0 0 1px rgba(236,234,230,0.08)' }}
						/>
						{status && (
							<span
								className="absolute left-2 bottom-2 rounded px-1.5 py-0.5 text-[11px] font-semibold"
								style={{ background: 'rgba(21,22,26,0.85)', color: 'var(--rr-text)' }}
							>
								{status}
							</span>
						)}
					</div>
				</AspectRatio>
				{!hideMeta && (
					<>
						<Text size="sm" fw={600} mt={8} lineClamp={1} title={movie.title}>
							{movie.title}
						</Text>
						<Group position="apart" spacing={4} mt={2} noWrap>
							<Text size="xs" color="dimmed" lineClamp={1}>
								{caption ?? movie.year ?? ''}
							</Text>
							<RatingBadge value={movie.rating} size="xs" />
						</Group>
					</>
				)}
			</Link>
			{showActions && <LibraryQuickActions movie={movie} />}
		</div>
	)
}

export default PosterCard
