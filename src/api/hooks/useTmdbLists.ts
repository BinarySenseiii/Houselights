import { useQuery } from '@tanstack/react-query'
import ms from 'ms'
import { TMDB_MOVIE_CACHE_KEY } from '../query-keys'
import { tmdbRequest } from '../request'

export const useTrendingMovies = () =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'trending-week'],
		queryFn: tmdbRequest.getTrending,
		staleTime: ms('1h'),
		select: data => data.results,
	})

export const useUpcomingMovies = () =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'upcoming'],
		queryFn: tmdbRequest.getUpcoming,
		staleTime: ms('1h'),
		// The most anticipated future releases, shown soonest first.
		select: data =>
			data.results
				.filter(m => m.poster_path)
				.sort((a, b) => (a.release_date ?? '').localeCompare(b.release_date ?? '')),
	})

export const useTmdbMovieInfo = (id: string | undefined, enabled = true) =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, { id, query: 'DETAILS' }],
		queryFn: () => tmdbRequest.getMovieInfo(id as string),
		enabled: !!id && enabled,
		staleTime: ms('1h'),
	})
