import { DiscoverFilters, filtersToQuery, withFilters } from './filters'

export interface Preset {
	id: string
	title: string
	description: string
	filters: DiscoverFilters
}

const preset = (id: string, title: string, description: string, filters: Partial<DiscoverFilters>): Preset => ({
	id,
	title,
	description,
	filters: withFilters(filters),
})

/** Rows on the Discover landing page. Each "See all" opens the same filters as a full, shareable search. */
export const CURATED: Preset[] = [
	preset('hidden-gems', 'Hidden gems', 'Rated 7.5 or more by fewer than a thousand people.', {
		minRating: 7.5,
		minVotes: 150,
		maxVotes: 1000,
		sort: 'vote_average.desc',
	}),
	preset('underrated', 'Underrated', 'Well liked since 2000, but never blockbusters.', {
		minRating: 7,
		minVotes: 1000,
		maxVotes: 4000,
		yearFrom: 2000,
		sort: 'vote_average.desc',
	}),
	preset('best-horror', 'Best horror', 'The highest rated horror with a real audience behind it.', {
		genres: [27],
		minVotes: 1500,
		sort: 'vote_average.desc',
	}),
	preset('best-sci-fi', 'Best science fiction', 'The highest rated science fiction.', {
		genres: [878],
		minVotes: 2000,
		sort: 'vote_average.desc',
	}),
	preset('classics', 'Classics', 'Before 1980, and still loved.', {
		yearTo: 1979,
		minVotes: 1000,
		sort: 'vote_average.desc',
	}),
]

/** Moods are genre blends: any of the listed genres, with a quality floor. */
export const MOODS: Preset[] = [
	preset('feel-good', 'Feel-good', 'Comedy, family and music.', {
		genres: [35, 10751, 10402],
		genreMode: 'any',
		minRating: 7,
		minVotes: 500,
	}),
	preset('edge-of-your-seat', 'Edge of your seat', 'Thrillers and crime.', {
		genres: [53, 80],
		genreMode: 'any',
		minRating: 7,
		minVotes: 500,
	}),
	preset('mind-bending', 'Mind-bending', 'Science fiction and mystery.', {
		genres: [878, 9648],
		genreMode: 'any',
		minRating: 7,
		minVotes: 500,
	}),
	preset('heartfelt', 'Heartfelt', 'Drama and romance.', {
		genres: [18, 10749],
		genreMode: 'all',
		minRating: 7,
		minVotes: 500,
	}),
	preset('adrenaline', 'Adrenaline', 'Action and adventure.', {
		genres: [28, 12],
		genreMode: 'any',
		minRating: 6.8,
		minVotes: 1000,
	}),
	preset('spooky', 'Spooky', 'Horror, for when the lights are off.', {
		genres: [27],
		minRating: 6.5,
		minVotes: 500,
	}),
]

export const DECADES: Preset[] = [1960, 1970, 1980, 1990, 2000, 2010, 2020].map(start =>
	preset(`${start}s`, `${start}s`, `The best of ${start}–${start + 9}.`, {
		yearFrom: start,
		yearTo: start + 9,
		minVotes: 500,
		sort: 'vote_average.desc',
	}),
)

const ALL = [...CURATED, ...MOODS, ...DECADES]

const key = (f: DiscoverFilters) => JSON.stringify(Object.entries(filtersToQuery(f)).sort())

/** The preset these filters came from, if they haven't been changed since. */
export const presetFor = (filters: DiscoverFilters): Preset | undefined => {
	const k = key(filters)
	return ALL.find(p => key(p.filters) === k)
}

/** Roulette pool: decent, well-known films, so a random pick is worth watching. */
export const ROULETTE_FILTERS = withFilters({ minRating: 6.8, minVotes: 800 })

/** A random page to draw from. TMDB caps pages at 500; deep pages are less known, so stay near the top. */
export const roulettePage = (totalPages: number, random: () => number = Math.random) =>
	1 + Math.floor(random() * Math.max(1, Math.min(totalPages, 25)))

export const pickRandom = <T>(items: T[], random: () => number = Math.random): T | undefined =>
	items.length ? items[Math.floor(random() * items.length)] : undefined
