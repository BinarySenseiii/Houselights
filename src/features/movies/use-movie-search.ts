'use client'

import { useQuery } from '@tanstack/react-query'
import { type MovieSummary } from './movie'

/** Film search through the app's own API (the TMDB key stays on the server). */
export function useMovieSearch(query: string) {
	const q = query.trim()
	return useQuery({
		queryKey: ['movie-search', q.toLowerCase()],
		enabled: q.length >= 2,
		staleTime: 5 * 60_000,
		queryFn: async ({ signal }) => {
			const res = await fetch(`/api/movies/search?q=${encodeURIComponent(q)}`, { signal })
			if (!res.ok) throw new Error('search failed')
			return ((await res.json()) as { results: MovieSummary[] }).results
		},
	})
}
