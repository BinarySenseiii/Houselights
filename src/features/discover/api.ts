import { getTmdbData } from '@/api/client'
import { TMDB_MOVIE_CACHE_KEY } from '@/api/query-keys'
import { ITmdbList } from '@/types/movie-types'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import ms from 'ms'
import { DiscoverFilters, filtersToTmdbParams } from './filters'

export type EntityKind = 'person' | 'company' | 'keyword'

export interface Entity {
	id: number
	name: string
	/** A person's known-for department, or a company's country, shown under the name. */
	detail?: string
	image?: string | null
}

interface Named {
	id: number
	name: string
}

export const discoverMovies = (filters: DiscoverFilters, page = 1) =>
	getTmdbData<ITmdbList>('/discover/movie', { params: filtersToTmdbParams(filters, page) })

/** Pages of results for the current filters; "Load more" asks for the next page. */
export const useDiscover = (filters: DiscoverFilters, enabled = true) =>
	useInfiniteQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'discover', filtersToTmdbParams(filters)],
		queryFn: ({ pageParam = 1 }) => discoverMovies(filters, pageParam),
		getNextPageParam: last => (last.page < Math.min(last.total_pages, 500) ? last.page + 1 : undefined),
		staleTime: ms('30m'),
		enabled,
	})

/** One row of results, for curated shelves. */
export const useDiscoverRow = (filters: DiscoverFilters, enabled = true) =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'discover', filtersToTmdbParams(filters)],
		queryFn: () => discoverMovies(filters, 1),
		select: data => data.results.filter(m => m.poster_path),
		staleTime: ms('1h'),
		enabled,
	})

export const useGenreList = () =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'genres'],
		queryFn: () => getTmdbData<{ genres: Named[] }>('/genre/movie/list'),
		select: data => data.genres,
		staleTime: ms('24h'),
	})

export const useLanguages = () =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'languages'],
		queryFn: () => getTmdbData<{ iso_639_1: string; english_name: string }[]>('/configuration/languages'),
		select: data =>
			data
				.filter(l => l.english_name && l.iso_639_1 !== 'xx')
				.map(l => ({ value: l.iso_639_1, label: l.english_name }))
				.sort((a, b) => a.label.localeCompare(b.label)),
		staleTime: ms('24h'),
	})

export const useCountries = () =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'countries'],
		queryFn: () => getTmdbData<{ iso_3166_1: string; english_name: string }[]>('/configuration/countries'),
		select: data =>
			data.map(c => ({ value: c.iso_3166_1, label: c.english_name })).sort((a, b) => a.label.localeCompare(b.label)),
		staleTime: ms('24h'),
	})

const imageUrl = (path?: string | null) => (path ? `https://image.tmdb.org/t/p/w92${path}` : null)

interface SearchResult {
	id: number
	name: string
	known_for_department?: string
	profile_path?: string | null
	logo_path?: string | null
	origin_country?: string
}

export const searchEntities = async (kind: EntityKind, query: string): Promise<Entity[]> => {
	const data = await getTmdbData<{ results: SearchResult[] }>(`/search/${kind}`, { params: { query, include_adult: false } })
	return data.results.slice(0, 8).map(r => ({
		id: r.id,
		name: r.name,
		detail: kind === 'person' ? r.known_for_department : kind === 'company' ? r.origin_country : undefined,
		image: imageUrl(r.profile_path ?? r.logo_path),
	}))
}

export const useEntitySearch = (kind: EntityKind, query: string) =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'search', kind, query],
		queryFn: () => searchEntities(kind, query),
		enabled: query.trim().length >= 2,
		staleTime: ms('1h'),
		keepPreviousData: true,
	})

/** Names for ids that arrive in the URL, so chips read "Christopher Nolan" rather than "525". */
export const useEntityNames = (kind: EntityKind, ids: number[]) =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'names', kind, ids],
		queryFn: async () => {
			const found = await Promise.all(
				ids.map(id =>
					getTmdbData<Named>(`/${kind}/${id}`)
						.then(r => [id, r.name] as const)
						.catch(() => [id, `#${id}`] as const),
				),
			)
			return Object.fromEntries(found) as Record<number, string>
		},
		enabled: ids.length > 0,
		staleTime: ms('24h'),
	})

/** TMDB's own "people who liked this also liked", by IMDb id. */
export const useRecommendations = (imdbId: string | undefined) =>
	useQuery({
		queryKey: [TMDB_MOVIE_CACHE_KEY, 'recommendations', imdbId],
		queryFn: async () => {
			// Recommendations take a TMDB id only (an IMDb id gives 404), so look the TMDB id up first.
			const found = await getTmdbData<{ movie_results: { id: number }[] }>(`/find/${imdbId}`, {
				params: { external_source: 'imdb_id' },
			})
			const tmdbId = found.movie_results[0]?.id
			if (!tmdbId) return []
			const recs = await getTmdbData<ITmdbList>(`/movie/${tmdbId}/recommendations`)
			if (recs.results.length >= 6) return recs.results
			// Less-known films have few recommendations; similar titles fill the row.
			const similar = await getTmdbData<ITmdbList>(`/movie/${tmdbId}/similar`)
			const seen = new Set(recs.results.map(r => r.id))
			return [...recs.results, ...similar.results.filter(r => !seen.has(r.id))]
		},
		enabled: !!imdbId,
		staleTime: ms('6h'),
	})
