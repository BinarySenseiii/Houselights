import Image from 'next/image'
import { UserAvatar } from '@/components/user/user-avatar'
import { posterUrl, type MovieSummary } from '@/features/movies/movie'
import { cn } from '@/lib/utils'

const GUESTS = ['Ayesha Khan', 'Jordan Lee', 'Sam Ortiz', 'Mei Tan']

/**
 * A sample movie-night invite, shaped like a ticket stub. On the landing page it uses this week's most
 * talked-about film, so it always looks like a night someone would actually plan.
 */
export function NightTicket({ movie, className }: { movie: MovieSummary | null; className?: string }) {
	const poster = movie ? posterUrl(movie.posterPath, 'w342') : null
	return (
		<div
			className={cn(
				'ticket relative grid grid-cols-[auto_1fr] overflow-hidden rounded-xl bg-card text-card-foreground shadow-2xl ring-1 shadow-black/40 ring-border',
				className,
			)}
			style={{ ['--tear' as string]: '72%' }}
		>
			<div className="relative w-28 sm:w-36">
				{poster ? (
					<Image src={poster} alt={movie?.title ?? ''} fill sizes="144px" className="object-cover" priority />
				) : (
					<div className="h-full w-full bg-velvet" />
				)}
			</div>
			<div className="flex min-w-0 flex-col p-4 sm:p-5">
				<p className="text-xs font-medium text-muted-foreground">Friday, 8:00 PM</p>
				<p className="mt-1 font-display text-3xl leading-none font-extrabold">Friday Frights</p>
				<p className="mt-1 text-sm text-muted-foreground">Hosted by Sam</p>
				<div className="mt-4 rounded-md bg-muted/60 p-2.5">
					<p className="text-[11px] text-muted-foreground">Tonight’s pick</p>
					<p className="truncate text-sm font-semibold">
						{movie ? `${movie.title}${movie.year ? ` (${movie.year})` : ''}` : 'Picked by vote'}
					</p>
				</div>
				<div className="mt-auto flex items-center gap-2 pt-4">
					<div className="flex -space-x-2">
						{GUESTS.map(name => (
							<UserAvatar key={name} name={name} size="sm" className="ring-2 ring-card" />
						))}
					</div>
					<p className="text-xs text-muted-foreground">4 going</p>
				</div>
			</div>
			<div className="col-span-2 flex items-center justify-between border-t border-dashed px-4 py-2.5 text-xs sm:px-5">
				<span className="font-medium">Admit everyone</span>
				<span className="flex items-center gap-1.5 text-muted-foreground">
					<span className="size-1.5 animate-bulb rounded-full bg-bulb" aria-hidden />
					Invite link live
				</span>
			</div>
		</div>
	)
}
