import { LibraryEntry } from './types'

/**
 * Numbers for the statistics page and Movie Wrapped. Everything comes from the movie snapshot kept on
 * each library entry, so it costs one Firestore query and no catalogue calls.
 */

export interface Count {
	label: string
	value: number
}

const watchedOf = (entries: LibraryEntry[]) => entries.filter(e => e.status === 'watched' || e.status === 'rewatch')

const tally = (labels: string[]) => {
	const counts = new Map<string, number>()
	labels.forEach(l => counts.set(l, (counts.get(l) ?? 0) + 1))
	return Array.from(counts.entries())
		.map(([label, value]) => ({ label, value }))
		.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

/** The top `max` counts, with the rest folded into "Other" so the chart never needs a ninth colour or row. */
export const topWithOther = (counts: Count[], max: number): Count[] => {
	if (counts.length <= max) return counts
	const rest = counts.slice(max - 1).reduce((sum, c) => sum + c.value, 0)
	return [...counts.slice(0, max - 1), { label: 'Other', value: rest }]
}

export const decadeOf = (year: number | null) => (year ? `${Math.floor(year / 10) * 10}s` : null)

export const languageName = (code: string) => {
	if (!code) return 'Unknown'
	try {
		return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code
	} catch {
		return code
	}
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/** Movies marked watched in each of the last twelve months, oldest first, including empty months. */
export const watchedByMonth = (entries: LibraryEntry[], now = new Date()): Count[] => {
	const months: { key: string; label: string }[] = []
	for (let i = 11; i >= 0; i--) {
		const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
		months.push({ key: monthKey(d), label: d.toLocaleDateString('en-US', { month: 'short' }) })
	}
	const counts = new Map<string, number>()
	watchedOf(entries).forEach(e => {
		if (!e.watchedAt) return
		const key = monthKey(e.watchedAt.toDate())
		counts.set(key, (counts.get(key) ?? 0) + 1)
	})
	return months.map(m => ({ label: m.label, value: counts.get(m.key) ?? 0 }))
}

export interface Insights {
	watched: number
	minutes: number
	favourites: number
	averageRating: number | null
	genres: Count[]
	decades: Count[]
	languages: Count[]
	longest: LibraryEntry | null
	shortest: LibraryEntry | null
	/** Years with at least one movie marked watched, newest first, for links to Wrapped. */
	years: number[]
}

export const computeInsights = (entries: LibraryEntry[]): Insights => {
	const watched = watchedOf(entries)
	const timed = watched.filter(e => e.runtime > 0).sort((a, b) => b.runtime - a.runtime)
	const rated = watched.filter(e => typeof e.rating === 'number' && e.rating > 0)
	const decades = tally(watched.map(e => decadeOf(e.year)).filter((d): d is string => !!d)).sort((a, b) =>
		a.label.localeCompare(b.label),
	)
	const years = Array.from(
		new Set(watched.filter(e => e.watchedAt).map(e => (e.watchedAt as NonNullable<LibraryEntry['watchedAt']>).toDate().getFullYear())),
	).sort((a, b) => b - a)
	return {
		watched: watched.length,
		minutes: watched.reduce((sum, e) => sum + (e.runtime || 0), 0),
		favourites: entries.filter(e => e.favorite).length,
		averageRating: rated.length
			? Math.round((rated.reduce((s, e) => s + (e.rating as number), 0) / rated.length) * 10) / 10
			: null,
		genres: topWithOther(tally(watched.flatMap(e => e.genres)), 8),
		decades,
		languages: topWithOther(tally(watched.map(e => languageName(e.language))), 5),
		longest: timed[0] ?? null,
		shortest: timed.length > 1 ? timed[timed.length - 1] : null,
		years,
	}
}

export interface Wrapped {
	year: number
	watched: LibraryEntry[]
	minutes: number
	topGenre: string | null
	topDecade: string | null
	busiestMonth: string | null
	highestRated: LibraryEntry | null
	longest: LibraryEntry | null
	first: LibraryEntry | null
	latest: LibraryEntry | null
	favouritesThisYear: LibraryEntry[]
}

/** One year in movies: everything marked watched during that calendar year. */
export const computeWrapped = (entries: LibraryEntry[], year: number): Wrapped => {
	const watched = watchedOf(entries)
		.filter(e => e.watchedAt && e.watchedAt.toDate().getFullYear() === year)
		.sort((a, b) => (a.watchedAt?.toMillis() ?? 0) - (b.watchedAt?.toMillis() ?? 0))
	const months = tally(
		watched.map(e => (e.watchedAt as NonNullable<LibraryEntry['watchedAt']>).toDate().toLocaleDateString('en-US', { month: 'long' })),
	)
	const byRating = [...watched].filter(e => e.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
	const byLength = [...watched].filter(e => e.runtime > 0).sort((a, b) => b.runtime - a.runtime)
	return {
		year,
		watched,
		minutes: watched.reduce((s, e) => s + (e.runtime || 0), 0),
		topGenre: tally(watched.flatMap(e => e.genres))[0]?.label ?? null,
		topDecade: tally(watched.map(e => decadeOf(e.year)).filter((d): d is string => !!d))[0]?.label ?? null,
		busiestMonth: months[0]?.value ? months[0].label : null,
		highestRated: byRating[0] ?? null,
		longest: byLength[0] ?? null,
		first: watched[0] ?? null,
		latest: watched[watched.length - 1] ?? null,
		favouritesThisYear: watched.filter(e => e.favorite),
	}
}
