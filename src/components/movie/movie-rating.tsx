import { Star } from 'lucide-react'
import { formatRating } from '@/features/movies/movie'
import { cn } from '@/lib/utils'

/** TMDB's audience score with a marquee-bulb star; nothing when too few people have rated it. */
export function MovieRating({
	rating,
	voteCount,
	className,
}: {
	rating: number
	voteCount: number
	className?: string
}) {
	const value = formatRating(rating, voteCount)
	if (!value) return null
	return (
		<span
			className={cn('inline-flex items-center gap-1 tabular-nums', className)}
			aria-label={`Rated ${value} out of 10 on TMDB`}
		>
			<Star className="size-3.5 fill-bulb text-bulb" aria-hidden />
			{value}
		</span>
	)
}
