import { ICredits, IImages, IMovie, IReviewResult, ITmdbList, ITmdbMovieDetails, ITmdbMovieResult, IVideos } from '@/types/movie-types'
import { getTmdbData } from '../client'
import {
	CREDITS_ENDPOINT,
	IMAGES_ENDPOINT,
	REVIEW_ENDPOINT,
	TmdbMovieDetails,
	VIDEOS_ENDPOINT,
	movieMetaDataEndpoint,
} from '../config'

export interface IMovieResponse {
	status: string
	data: {
		movie: IMovie
	}
}

const IMDB_PARAMS = {
	params: {
		external_source: 'imdb_id',
	},
}

const tmdbRequest = {
	getMovieDetails: (imdbCode: string) => getTmdbData<ITmdbMovieResult>(TmdbMovieDetails(imdbCode), IMDB_PARAMS),
	getMovieCredits: (imdbCode: string) => getTmdbData<ICredits>(movieMetaDataEndpoint(imdbCode, CREDITS_ENDPOINT)),
	getMovieImages: (imdbCode: string) => getTmdbData<IImages>(movieMetaDataEndpoint(imdbCode, IMAGES_ENDPOINT)),
	getMovieVideos: (imdbCode: string) => getTmdbData<IVideos>(movieMetaDataEndpoint(imdbCode, VIDEOS_ENDPOINT)),
	getMovieReviews: (imdbCode: string) => getTmdbData<IReviewResult>(movieMetaDataEndpoint(imdbCode, REVIEW_ENDPOINT)),
	/** Full details; TMDB accepts an IMDb id or a TMDB id here. */
	getMovieInfo: (id: string | number) => getTmdbData<ITmdbMovieDetails>(`/movie/${id}`),
	getExternalIds: (tmdbId: string | number) => getTmdbData<{ imdb_id: string | null }>(`/movie/${tmdbId}/external_ids`),
	getTrending: () => getTmdbData<ITmdbList>('/trending/movie/week'),
	/** Future theatrical releases, most anticipated first. */
	getUpcoming: () =>
		getTmdbData<ITmdbList>('/discover/movie', {
			params: {
				'primary_release_date.gte': new Date().toISOString().slice(0, 10),
				sort_by: 'popularity.desc',
				with_release_type: '2|3',
				include_adult: false,
			},
		}),
}

export default tmdbRequest
