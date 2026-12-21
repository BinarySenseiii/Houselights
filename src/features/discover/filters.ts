/**
 * Discover filters live in the URL, so a refresh, the back button or a shared link all keep them.
 * This module turns the URL query into filters, filters into TMDB /discover/movie parameters,
 * and filters back into a URL query. It has no React or network code, so it is unit tested.
 */

export const SORTS = [
	{ value: 'popularity.desc', label: 'Most popular' },
	{ value: 'vote_average.desc', label: 'Highest rated' },
	{ value: 'primary_release_date.desc', label: 'Newest' },
	{ value: 'primary_release_date.asc', label: 'Oldest' },
	{ value: 'revenue.desc', label: 'Biggest box office' },
] as const
export type DiscoverSort = (typeof SORTS)[number]['value']
const SORT_VALUES = new Set<string>(SORTS.map(s => s.value))

export const MIN_YEAR = 1900
export const MAX_RUNTIME = 300

export interface DiscoverFilters {
	genres: number[]
	/** all: every chosen genre; any: at least one. */
	genreMode: 'all' | 'any'
	yearFrom: number | null
	yearTo: number | null
	minRating: number | null
	minVotes: number | null
	maxVotes: number | null
	runtimeMin: number | null
	runtimeMax: number | null
	language: string | null
	country: string | null
	cast: number[]
	crew: number[]
	companies: number[]
	keywords: number[]
	sort: DiscoverSort
}

export const EMPTY_FILTERS: DiscoverFilters = {
	genres: [],
	genreMode: 'all',
	yearFrom: null,
	yearTo: null,
	minRating: null,
	minVotes: null,
	maxVotes: null,
	runtimeMin: null,
	runtimeMax: null,
	language: null,
	country: null,
	cast: [],
	crew: [],
	companies: [],
	keywords: [],
	sort: 'popularity.desc',
}

type Query = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

const int = (v: string | string[] | undefined, min: number, max: number): number | null => {
	const n = Number(first(v))
	return Number.isInteger(n) && n >= min && n <= max ? n : null
}

const num = (v: string | string[] | undefined, min: number, max: number): number | null => {
	const raw = first(v)
	if (raw === undefined || raw === '') return null
	const n = Number(raw)
	return Number.isFinite(n) && n >= min && n <= max ? n : null
}

const ids = (v: string | string[] | undefined): number[] => {
	const raw = first(v)
	if (!raw) return []
	return Array.from(new Set(raw.split(',').map(Number).filter(n => Number.isInteger(n) && n > 0))).slice(0, 10)
}

const code = (v: string | string[] | undefined, length: number) => {
	const raw = first(v)
	return raw && new RegExp(`^[a-zA-Z]{${length}}$`).test(raw) ? raw : null
}

export const parseFilters = (query: Query, now = new Date()): DiscoverFilters => {
	const maxYear = now.getFullYear() + 5
	let yearFrom = int(query.from, MIN_YEAR, maxYear)
	let yearTo = int(query.to, MIN_YEAR, maxYear)
	if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom]
	let runtimeMin = int(query.rmin, 0, MAX_RUNTIME)
	let runtimeMax = int(query.rmax, 0, MAX_RUNTIME)
	if (runtimeMin !== null && runtimeMax !== null && runtimeMin > runtimeMax) [runtimeMin, runtimeMax] = [runtimeMax, runtimeMin]
	const sort = first(query.sort)
	return {
		genres: ids(query.genres),
		genreMode: first(query.gmode) === 'any' ? 'any' : 'all',
		yearFrom,
		yearTo,
		minRating: num(query.rating, 0, 10),
		minVotes: int(query.votes, 0, 1_000_000),
		maxVotes: int(query.maxvotes, 0, 1_000_000),
		runtimeMin,
		runtimeMax,
		language: code(query.lang, 2)?.toLowerCase() ?? null,
		country: code(query.country, 2)?.toUpperCase() ?? null,
		cast: ids(query.cast),
		crew: ids(query.crew),
		companies: ids(query.company),
		keywords: ids(query.keywords),
		sort: sort && SORT_VALUES.has(sort) ? (sort as DiscoverSort) : 'popularity.desc',
	}
}

/** The URL query for these filters, leaving out anything at its default. */
export const filtersToQuery = (f: DiscoverFilters): Record<string, string> => {
	const q: Record<string, string> = {}
	if (f.genres.length) q.genres = f.genres.join(',')
	if (f.genres.length > 1 && f.genreMode === 'any') q.gmode = 'any'
	if (f.yearFrom) q.from = String(f.yearFrom)
	if (f.yearTo) q.to = String(f.yearTo)
	if (f.minRating !== null) q.rating = String(f.minRating)
	if (f.minVotes !== null) q.votes = String(f.minVotes)
	if (f.maxVotes !== null) q.maxvotes = String(f.maxVotes)
	if (f.runtimeMin !== null) q.rmin = String(f.runtimeMin)
	if (f.runtimeMax !== null) q.rmax = String(f.runtimeMax)
	if (f.language) q.lang = f.language
	if (f.country) q.country = f.country
	if (f.cast.length) q.cast = f.cast.join(',')
	if (f.crew.length) q.crew = f.crew.join(',')
	if (f.companies.length) q.company = f.companies.join(',')
	if (f.keywords.length) q.keywords = f.keywords.join(',')
	if (f.sort !== 'popularity.desc') q.sort = f.sort
	return q
}

/**
 * Votes guard rating sorts: without a floor, "highest rated" fills up with films three people rated 10.
 */
const DEFAULT_MIN_VOTES_FOR_RATING = 200

/** Parameters for TMDB /discover/movie. */
export const filtersToTmdbParams = (f: DiscoverFilters, page = 1): Record<string, string | number | boolean> => {
	const p: Record<string, string | number | boolean> = {
		include_adult: false,
		include_video: false,
		sort_by: f.sort,
		page: Math.min(Math.max(1, Math.floor(page)), 500),
	}
	if (f.genres.length) p.with_genres = f.genres.join(f.genreMode === 'any' ? '|' : ',')
	if (f.yearFrom) p['primary_release_date.gte'] = `${f.yearFrom}-01-01`
	if (f.yearTo) p['primary_release_date.lte'] = `${f.yearTo}-12-31`
	if (f.minRating !== null) p['vote_average.gte'] = f.minRating
	const ratingMatters = f.minRating !== null || f.sort === 'vote_average.desc'
	const minVotes = f.minVotes ?? (ratingMatters ? DEFAULT_MIN_VOTES_FOR_RATING : null)
	if (minVotes !== null) p['vote_count.gte'] = minVotes
	if (f.maxVotes !== null) p['vote_count.lte'] = f.maxVotes
	if (f.runtimeMin !== null) p['with_runtime.gte'] = f.runtimeMin
	if (f.runtimeMax !== null) p['with_runtime.lte'] = f.runtimeMax
	if (f.language) p.with_original_language = f.language
	if (f.country) p.with_origin_country = f.country
	if (f.cast.length) p.with_cast = f.cast.join(',')
	if (f.crew.length) p.with_crew = f.crew.join(',')
	if (f.companies.length) p.with_companies = f.companies.join('|')
	if (f.keywords.length) p.with_keywords = f.keywords.join(',')
	// "Newest" means released, not announced, and a rating only means something once people have seen
	// the film: unreleased titles collect hype votes.
	if ((f.sort === 'primary_release_date.desc' || ratingMatters) && !f.yearTo)
		p['primary_release_date.lte'] = new Date().toISOString().slice(0, 10)
	return p
}

/** How many filters are set, for the "Filters (3)" button. Sort is not a filter. */
export const countActive = (f: DiscoverFilters) =>
	[
		f.genres.length > 0,
		f.yearFrom !== null || f.yearTo !== null,
		f.minRating !== null,
		f.minVotes !== null || f.maxVotes !== null,
		f.runtimeMin !== null || f.runtimeMax !== null,
		f.language !== null,
		f.country !== null,
		f.cast.length > 0,
		f.crew.length > 0,
		f.companies.length > 0,
		f.keywords.length > 0,
	].filter(Boolean).length

export const hasFilters = (f: DiscoverFilters) => countActive(f) > 0 || f.sort !== 'popularity.desc'

export const withFilters = (base: Partial<DiscoverFilters>): DiscoverFilters => ({ ...EMPTY_FILTERS, ...base })
