import { Film } from 'lucide-react'
import Image from 'next/image'
import { type ReactNode } from 'react'
import { Link } from '@/components/layout/page-transition'
import { MovieRating } from '@/components/movie/movie-rating'
import { movieHref, posterUrl, type MovieSummary } from '@/features/movies/movie'
import { cn } from '@/lib/utils'

/** A poster, title, year and rating, linking to the film. `action` sits over the poster's corner. */
export function MovieCard({
	movie,
	action,
	priority,
	className,
}: {
	movie: MovieSummary
	action?: ReactNode
	priority?: boolean
	className?: string
}) {
	const poster = posterUrl(movie.posterPath, 'w342')
	return (
		<article className={cn('group relative', className)}>
			<Link href={movieHref(movie.id)} className="block rounded-lg focus-visible:outline-offset-4">
				<div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-muted ring-1 ring-border transition-transform duration-300 group-hover:-translate-y-1">
					{poster ? (
						<Image
							src={poster}
							alt=""
							fill
							priority={priority}
							sizes="(min-width: 1280px) 15vw, (min-width: 768px) 22vw, 45vw"
							className="object-cover"
						/>
					) : (
						<div className="grid h-full place-items-center text-muted-foreground">
							<Film className="size-8" aria-hidden />
						</div>
					)}
				</div>
				<h3 className="mt-2.5 line-clamp-2 font-sans text-sm leading-snug font-semibold tracking-normal">
					{movie.title}
				</h3>
				<p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
					{movie.year && <span>{movie.year}</span>}
					<MovieRating rating={movie.rating} voteCount={movie.voteCount} />
				</p>
			</Link>
			{action && <div className="absolute top-2 right-2">{action}</div>}
		</article>
	)
}

export function MovieGrid({
	movies,
	action,
	className,
}: {
	movies: MovieSummary[]
	action?: (movie: MovieSummary) => ReactNode
	className?: string
}) {
	return (
		<div
			className={cn(
				'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
				className,
			)}
		>
			{movies.map((movie, i) => (
				<MovieCard key={movie.id} movie={movie} priority={i < 6} action={action?.(movie)} />
			))}
		</div>
	)
}

export function MovieGridSkeleton({ count = 12 }: { count?: number }) {
	return (
		<div
			className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
			aria-busy="true"
		>
			{Array.from({ length: count }, (_, i) => (
				<div key={i}>
					<div className="aspect-[2/3] animate-pulse rounded-lg bg-muted" />
					<div className="mt-3 h-3 w-3/4 animate-pulse rounded bg-muted" />
					<div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-muted" />
				</div>
			))}
		</div>
	)
}
