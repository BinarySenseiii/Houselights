import { getBackdropImage } from '@/api/config'
import useTmdbMovie from '@/api/hooks/useTmdbMovie'
import { isLowQualityBackdrop } from './snapshot'

/** Returns a full-size TMDB backdrop for a movie whose stored backdrop is missing or low quality. */
export const useSharpBackdrop = (movie: { movieId: string; backdrop: string } | undefined) => {
	const needsLookup = !!movie && isLowQualityBackdrop(movie.backdrop)
	const { data } = useTmdbMovie(needsLookup ? movie!.movieId : '')
	if (!movie) return ''
	if (!needsLookup) return movie.backdrop
	return getBackdropImage(data?.at(0)?.backdrop_path) || ''
}
