import Image from 'next/image'
import { posterUrl, type MovieSummary } from '@/features/movies/movie'
import { cn } from '@/lib/utils'

/** Two rows of this week's posters drifting slowly in opposite directions. Pure CSS; still with reduced motion. */
export function PosterMarquee({ movies }: { movies: MovieSummary[] }) {
	const withPosters = movies.filter(m => m.posterPath)
	if (withPosters.length < 8) return null
	const half = Math.ceil(withPosters.length / 2)
	const rows = [withPosters.slice(0, half), withPosters.slice(half)]
	return (
		<div
			className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)] py-2"
			aria-label="Films trending this week"
		>
			{rows.map((row, r) => (
				<div
					key={r}
					className={cn(
						'flex w-max animate-marquee gap-3 py-1.5 hover:[animation-play-state:paused]',
						r === 1 && '[animation-direction:reverse]',
					)}
					style={{ ['--marquee-duration' as string]: `${row.length * 6}s` }}
				>
					{[...row, ...row].map((movie, i) => (
						<div
							key={`${movie.id}-${i}`}
							className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-md bg-muted sm:w-36"
							aria-hidden={i >= row.length}
						>
							<Image
								src={posterUrl(movie.posterPath, 'w185')!}
								alt={i < row.length ? movie.title : ''}
								fill
								sizes="144px"
								className="object-cover"
							/>
						</div>
					))}
				</div>
			))}
		</div>
	)
}
