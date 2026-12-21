import getConfig from 'next/config'

export const TMDB_API_BASEURL = 'https://api.themoviedb.org/3'

/**
 * The TMDB key lives only on the server. `serverRuntimeConfig` is never sent to the browser,
 * so the key stays out of the client bundle even though `.env.local` may still name it
 * NEXT_PUBLIC_API_KEY (see next.config.js).
 */
export const getTmdbKey = (): string => {
	const { serverRuntimeConfig } = getConfig() ?? {}
	const key: string | undefined = serverRuntimeConfig?.tmdbKey
	if (!key) throw new Error('TMDB_API_KEY is not set. Add it to .env.local (see .env-example).')
	return key
}

/** First path segments the proxy forwards. Anything else is refused, so the route is not an open proxy. */
export const ALLOWED_TMDB_ROOTS = new Set([
	'movie',
	'tv',
	'find',
	'trending',
	'discover',
	'search',
	'genre',
	'person',
	'collection',
	'company',
	'keyword',
	'configuration',
	'watch',
])

export const isAllowedTmdbPath = (segments: string[]): boolean =>
	segments.length > 0 &&
	ALLOWED_TMDB_ROOTS.has(segments[0]) &&
	segments.every(s => /^[A-Za-z0-9_\-]+$/.test(s))
