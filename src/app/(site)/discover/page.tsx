import { ChevronLeft, ChevronRight, Clapperboard } from 'lucide-react'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Link } from '@/components/layout/page-transition'
import { DiscoverControls } from '@/components/movie/discover-controls'
import { MovieGrid, MovieGridSkeleton } from '@/components/movie/movie-card'
import { SuggestToNight } from '@/components/movie/suggest-to-night'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { MOVIE_LISTS, isMovieListKind, type MoviePage } from '@/features/movies/movie'
import { discoverByGenre, getGenres, getMovieList, searchMovies } from '@/server/tmdb'

export const metadata: Metadata = {
	title: 'Discover films',
	description:
		'Browse trending, popular and all-time great films, search any title, and suggest one for your next movie night.',
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

export default function DiscoverPage({ searchParams }: { searchParams: SearchParams }) {
	return (
		<div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
			<h1 className="text-6xl leading-[0.9] sm:text-7xl">Find tonight’s film</h1>
			<p className="mt-3 max-w-xl text-muted-foreground">
				Every film on TMDB. Search for one you have in mind, or browse what people are watching.
			</p>
			<div className="mt-8">
				<Suspense fallback={<div className="h-28" />}>
					<Controls />
				</Suspense>
			</div>
			<div className="mt-10">
				<Suspense fallback={<MovieGridSkeleton />}>
					<Results searchParams={searchParams} />
				</Suspense>
			</div>
		</div>
	)
}

async function Controls() {
	const genres = await getGenres().catch(() => [])
	return <DiscoverControls genres={genres} />
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
	const params = await searchParams
	const q = first(params.q).trim()
	const list = isMovieListKind(first(params.list))
		? (first(params.list) as (typeof MOVIE_LISTS)[number]['kind'])
		: 'trending-week'
	const genre = Number(first(params.genre)) || null
	const page = Math.min(500, Math.max(1, Number(first(params.page)) || 1))

	let data: MoviePage
	let heading: string
	try {
		if (q) {
			data = await searchMovies(q, page)
			heading = `Results for “${q}”`
		} else if (genre) {
			const genres = await getGenres()
			data = await discoverByGenre(genre, page)
			heading = `Popular ${genres.find(g => g.id === genre)?.name ?? ''} films`.replace('  ', ' ')
		} else {
			data = await getMovieList(list, page)
			heading = MOVIE_LISTS.find(l => l.kind === list)?.label ?? 'Trending this week'
		}
	} catch {
		return (
			<Empty className="border">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Clapperboard />
					</EmptyMedia>
					<EmptyTitle>The film library isn’t answering</EmptyTitle>
					<EmptyDescription>TMDB couldn’t be reached just now. Try again in a minute.</EmptyDescription>
				</EmptyHeader>
			</Empty>
		)
	}

	if (!data.results.length)
		return (
			<Empty className="border">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Clapperboard />
					</EmptyMedia>
					<EmptyTitle>No films found</EmptyTitle>
					<EmptyDescription>Check the spelling, or try fewer words. Original titles work too.</EmptyDescription>
				</EmptyHeader>
			</Empty>
		)

	const pageHref = (n: number) => {
		const sp = new URLSearchParams()
		for (const [k, v] of Object.entries(params)) if (k !== 'page' && first(v)) sp.set(k, first(v))
		if (n > 1) sp.set('page', String(n))
		return `/discover${sp.size ? `?${sp}` : ''}`
	}

	return (
		<section aria-labelledby="results-heading">
			<h2 id="results-heading" className="mb-6 text-3xl">
				{heading}
			</h2>
			<MovieGrid movies={data.results} action={movie => <SuggestToNight movie={movie} variant="icon" />} />
			{data.totalPages > 1 && (
				<nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-3">
					{page > 1 && (
						<Button variant="outline" asChild>
							<Link href={pageHref(page - 1)}>
								<ChevronLeft /> Previous
							</Link>
						</Button>
					)}
					<span className="text-sm text-muted-foreground tabular-nums">
						Page {page} of {data.totalPages}
					</span>
					{page < data.totalPages && (
						<Button variant="outline" asChild>
							<Link href={pageHref(page + 1)}>
								Next <ChevronRight />
							</Link>
						</Button>
					)}
				</nav>
			)}
		</section>
	)
}
