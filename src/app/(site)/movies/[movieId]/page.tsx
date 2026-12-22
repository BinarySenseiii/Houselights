import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { MovieCard } from '@/components/movie/movie-card'
import { MovieRating } from '@/components/movie/movie-rating'
import { SuggestToNight } from '@/components/movie/suggest-to-night'
import { TrailerButton } from '@/components/movie/trailer-button'
import { WhereToWatch } from '@/components/movie/where-to-watch'
import { UserAvatar } from '@/components/user/user-avatar'
import { backdropUrl, formatRuntime, posterUrl, profileUrl } from '@/features/movies/movie'
import { getMovie } from '@/server/tmdb'

type Params = Promise<{ movieId: string }>

const idOf = (raw: string) => {
	const id = Number(raw)
	return Number.isSafeInteger(id) && id > 0 ? id : null
}

async function load(params: Params) {
	const id = idOf((await params).movieId)
	if (!id) notFound()
	const movie = await getMovie(id).catch(() => null)
	if (!movie) notFound()
	return movie
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
	const id = idOf((await params).movieId)
	const movie = id ? await getMovie(id).catch(() => null) : null
	if (!movie) return { title: 'Film not found' }
	const description = movie.overview.slice(0, 180) || `Plan a movie night around ${movie.title}.`
	const image = backdropUrl(movie.backdropPath, 'w1280') ?? posterUrl(movie.posterPath, 'w780')
	return {
		title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
		description,
		openGraph: { title: movie.title, description, images: image ? [{ url: image }] : undefined },
	}
}

export default function MoviePage({ params }: { params: Params }) {
	return (
		<Suspense fallback={<MovieSkeleton />}>
			<MovieDetailsView params={params} />
		</Suspense>
	)
}

async function MovieDetailsView({ params }: { params: Params }) {
	const movie = await load(params)
	const backdrop = backdropUrl(movie.backdropPath, 'w1280')
	const poster = posterUrl(movie.posterPath, 'w500')
	const runtime = formatRuntime(movie.runtime)

	return (
		<article>
			<header className="relative isolate overflow-hidden">
				{backdrop && (
					<Image
						src={backdrop}
						alt=""
						fill
						priority
						sizes="100vw"
						className="-z-20 object-cover object-top opacity-45 dark:opacity-35"
					/>
				)}
				<div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/80 to-background/10" />
				<div className="mx-auto grid max-w-7xl gap-8 px-4 pt-16 pb-12 sm:px-6 md:grid-cols-[14rem_1fr] lg:px-8 lg:pt-28">
					<div className="relative mx-auto aspect-[2/3] w-44 overflow-hidden rounded-xl bg-muted shadow-2xl ring-1 ring-border md:mx-0 md:w-56">
						{poster && (
							<Image src={poster} alt={`${movie.title} poster`} fill priority sizes="224px" className="object-cover" />
						)}
					</div>
					<div className="flex flex-col justify-end">
						<h1 className="text-5xl leading-[0.9] sm:text-7xl">{movie.title}</h1>
						{movie.tagline && <p className="mt-3 text-lg text-muted-foreground italic">{movie.tagline}</p>}
						<p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
							{movie.year && <span>{movie.year}</span>}
							{runtime && <span>{runtime}</span>}
							<MovieRating rating={movie.rating} voteCount={movie.voteCount} className="text-foreground" />
							{movie.directors.length > 0 && <span>Directed by {movie.directors.join(' and ')}</span>}
						</p>
						{movie.genres.length > 0 && (
							<ul className="mt-4 flex flex-wrap gap-2" aria-label="Genres">
								{movie.genres.map(g => (
									<li key={g.id} className="rounded-full border bg-card/60 px-3 py-1 text-xs">
										{g.name}
									</li>
								))}
							</ul>
						)}
						<div className="mt-7 flex flex-wrap gap-3">
							<SuggestToNight movie={movie} />
							{movie.trailerKey && <TrailerButton youtubeKey={movie.trailerKey} title={movie.title} />}
						</div>
					</div>
				</div>
			</header>

			<div className="mx-auto grid max-w-7xl gap-12 px-4 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:px-8">
				<div className="space-y-12">
					<section aria-labelledby="overview">
						<h2 id="overview" className="text-3xl">
							The story
						</h2>
						<p className="mt-3 max-w-prose text-lg leading-relaxed text-muted-foreground">
							{movie.overview || 'TMDB doesn’t have a synopsis for this film yet.'}
						</p>
					</section>
					{movie.cast.length > 0 && (
						<section aria-labelledby="cast">
							<h2 id="cast" className="text-3xl">
								Cast
							</h2>
							<ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
								{movie.cast.map(c => (
									<li key={c.id} className="flex items-center gap-3">
										<UserAvatar name={c.name} photo={profileUrl(c.profilePath)} size="lg" />
										<span className="min-w-0 text-sm">
											<span className="block truncate font-medium">{c.name}</span>
											<span className="block truncate text-muted-foreground">{c.character}</span>
										</span>
									</li>
								))}
							</ul>
						</section>
					)}
				</div>
				<aside aria-labelledby="where" className="h-fit rounded-xl border bg-card p-6">
					<h2 id="where" className="text-3xl">
						Where to watch
					</h2>
					<p className="mt-1 mb-4 text-sm text-muted-foreground">
						Planning to watch on your own services? Start a shared countdown in the screening room.
					</p>
					<WhereToWatch providers={movie.providers} />
				</aside>
			</div>

			{movie.similar.length > 0 && (
				<section aria-labelledby="similar" className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
					<h2 id="similar" className="text-3xl">
						If your group likes this
					</h2>
					<div className="no-scrollbar mt-6 flex gap-4 overflow-x-auto pb-2">
						{movie.similar.map(m => (
							<MovieCard key={m.id} movie={m} className="w-36 shrink-0 sm:w-40" />
						))}
					</div>
				</section>
			)}
		</article>
	)
}

function MovieSkeleton() {
	return (
		<div
			className="mx-auto grid max-w-7xl gap-8 px-4 pt-28 pb-12 sm:px-6 md:grid-cols-[14rem_1fr] lg:px-8"
			aria-busy="true"
		>
			<div className="mx-auto aspect-[2/3] w-44 animate-pulse rounded-xl bg-muted md:w-56" />
			<div className="flex flex-col justify-end gap-3">
				<div className="h-14 w-2/3 animate-pulse rounded bg-muted" />
				<div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
				<div className="h-10 w-64 animate-pulse rounded bg-muted" />
			</div>
		</div>
	)
}
