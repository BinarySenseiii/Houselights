import { IMovie } from '@/types/movie-types'
import { useQuery } from '@tanstack/react-query'
import ms from 'ms'
import { YTS_MOVIE_CACHE_KEY } from '../query-keys'
import { ytsRequest } from '../request'

export interface IMovieResponse {
	status: string
	data: {
		movie: IMovie
	}
}

const useMovie = (imdbCode: string) =>
	useQuery({
		queryKey: [YTS_MOVIE_CACHE_KEY, { imdbCode }],
		queryFn: () => ytsRequest.getMovie<IMovieResponse>(imdbCode),
		staleTime: ms('5s'),
		// YTS answers unknown IMDb ids with an empty movie whose id is 0.
		select: data => (data?.data?.movie?.id ? data.data.movie : undefined),
	})

export default useMovie
