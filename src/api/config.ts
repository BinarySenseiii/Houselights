export const LIST_MOVIES = '/list_movies.json'
export const ytsMovieDetails = '/movie_details.json'
export const ytsMovieSuggestions = '/movie_suggestions.json'

export const TmdbMovieDetails = (imdbCode: string) => `/find/${imdbCode}`
export const movieMetaDataEndpoint = (movieId: string, ENDPOINT: string) => `/movie/${movieId}/${ENDPOINT}`
export const CREDITS_ENDPOINT = 'credits'
export const IMAGES_ENDPOINT = 'images?&append_to_response=images'
export const VIDEOS_ENDPOINT = 'videos'
export const REVIEW_ENDPOINT = 'reviews'

export const getMovieImages = (movieId: string | number) => `/movie/${movieId}/images?&append_to_response=images`

export const movieSuggestions = (id?: number) => `/movie_suggestions.json?movie_id=${id}`

export const IMAGE_BASE_URL: string = 'https://image.tmdb.org/t/p/'
// Sizes: w300, w780, w1280, original
export const BACKDROP_SIZE: string = 'w1280'
// w92, w154, w185, w342, w500, w780, original
export const POSTER_SIZE: string = 'w780'
export const LOGO_SIZE: string = 'w300'
export const CAST_IMAGE_SIZE: string = 'w185'

// Each getter returns '' when TMDB has no image, so callers can show a fallback instead of requesting `/null`.
const tmdbImage = (size: string, path?: string | null) => (path ? `${IMAGE_BASE_URL}${size}/${path.replace(/^\//, '')}` : '')

export const getBackdropImage = (path?: string | null) => tmdbImage(BACKDROP_SIZE, path)

export const getPosterImage = (path?: string | null) => tmdbImage(POSTER_SIZE, path)

export const getSmallPosterImage = (path?: string | null) => tmdbImage('w342', path)

export const getLogoImage = (path?: string | null) => tmdbImage(LOGO_SIZE, path)

export const getCastImage = (path?: string | null) => tmdbImage(CAST_IMAGE_SIZE, path)

export const getReviewImage = (path?: string | null) => tmdbImage('w185', path)

export const NOT_FOUND_TEXT = 'No synopsis is available for this movie yet.'
