'use client'

import Image from 'next/image'
import { toast } from 'sonner'
import { Link } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-provider'
import { phaseOf } from '@/features/movie-night/logic'
import { settlePick, type Night, type PickedMovie } from '@/features/movie-night/night-repository'
import { movieHref } from '@/features/movies/movie'

/** Tonight's film, once it's settled: poster, title, a link to its page, and the host's way to reopen the vote. */
export function PickedFilm({ night, isHost }: { night: Night; isHost: boolean }) {
	const { user, profile } = useAuth()
	const picked = night.picked as PickedMovie
	const past = phaseOf(night.scheduledAt?.toDate() ?? null) === 'past'
	return (
		<section aria-label="The film" className="grain relative overflow-hidden rounded-xl bg-velvet text-[#f5eee8]">
			{picked.poster && (
				<Image
					src={picked.poster}
					alt=""
					fill
					sizes="600px"
					className="-z-10 scale-110 object-cover opacity-25 blur-2xl"
				/>
			)}
			<div className="flex gap-5 p-5 sm:p-6">
				<div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-lg bg-black/30 shadow-xl sm:w-28">
					{picked.poster && <Image src={picked.poster} alt="" fill sizes="112px" className="object-cover" />}
				</div>
				<div className="flex min-w-0 flex-col justify-center">
					<p className="text-sm text-[#f5eee8]/70">{past ? 'You watched' : 'Tonight’s film'}</p>
					<h2 className="mt-1 line-clamp-2 text-4xl leading-[0.95]">{picked.title}</h2>
					{picked.year && <p className="mt-1 text-sm text-[#f5eee8]/70">{picked.year}</p>}
					<div className="mt-4 flex flex-wrap gap-2">
						<Button size="sm" variant="secondary" asChild>
							<Link href={movieHref(picked.tmdbId)}>Film details and where to watch</Link>
						</Button>
						{isHost && (
							<Button
								size="sm"
								variant="ghost"
								className="text-[#f5eee8] hover:bg-white/10 hover:text-[#f5eee8]"
								onClick={() =>
									user &&
									settlePick(night, user, profile, null).catch(() =>
										toast.error('Couldn’t reopen the vote. Try again.'),
									)
								}
							>
								Reopen the vote
							</Button>
						)}
					</div>
				</div>
			</div>
		</section>
	)
}
