/** TMDB movie genre ids. They have been stable for years; the filter UI still loads the live list. */
export const TMDB_GENRES: Record<string, number> = {
	Action: 28,
	Adventure: 12,
	Animation: 16,
	Comedy: 35,
	Crime: 80,
	Documentary: 99,
	Drama: 18,
	Family: 10751,
	Fantasy: 14,
	History: 36,
	Horror: 27,
	Music: 10402,
	Mystery: 9648,
	Romance: 10749,
	'Science Fiction': 878,
	Thriller: 53,
	War: 10752,
	Western: 37,
}

/** YTS and TMDB name a few genres differently. Genres with no TMDB match return null. */
const ALIASES: Record<string, string> = {
	'Sci-Fi': 'Science Fiction',
	SciFi: 'Science Fiction',
	Musical: 'Music',
	'Film-Noir': 'Crime',
}

export const tmdbGenreId = (name: string): number | null => {
	const canonical = ALIASES[name] ?? name
	return TMDB_GENRES[canonical] ?? null
}
