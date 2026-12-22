import { FinalCta } from '@/components/marketing/final-cta'
import { Hero } from '@/components/marketing/hero'
import { HowItWorks } from '@/components/marketing/how-it-works'
import { PosterMarquee } from '@/components/marketing/poster-marquee'
import { ScreeningShowcase } from '@/components/marketing/screening-showcase'
import { type MovieSummary } from '@/features/movies/movie'
import { getMovieList } from '@/server/tmdb'

async function trending(): Promise<MovieSummary[]> {
	try {
		return (await getMovieList('trending-week')).results
	} catch {
		return []
	}
}

export default async function LandingPage() {
	const movies = await trending()
	const featured = movies.find(m => m.posterPath && m.backdropPath) ?? null
	return (
		<>
			<Hero featured={featured} />
			<PosterMarquee movies={movies.slice(0, 24)} />
			<HowItWorks />
			<ScreeningShowcase movie={movies.find(m => m.backdropPath && m.id !== featured?.id) ?? featured} />
			<FinalCta />
		</>
	)
}
