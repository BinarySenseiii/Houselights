import { LibraryEntry, LibraryShelf } from './types'

const millis = (t: { toMillis(): number } | null | undefined) => (t ? t.toMillis() : 0)

export const entriesForShelf = (entries: LibraryEntry[], shelf: LibraryShelf) =>
	entries.filter(e => (shelf === 'favorites' ? e.favorite : e.status === shelf))

export type LibrarySort = 'recent' | 'title' | 'year' | 'rating'

export const sortEntries = (entries: LibraryEntry[], sort: LibrarySort) => {
	const copy = [...entries]
	switch (sort) {
		case 'title':
			return copy.sort((a, b) => a.title.localeCompare(b.title))
		case 'year':
			return copy.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
		case 'rating':
			return copy.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
		default:
			return copy.sort((a, b) => millis(b.updatedAt) - millis(a.updatedAt))
	}
}

export interface LibraryStats {
	watched: number
	watchlist: number
	watching: number
	favorites: number
	minutesWatched: number
	topGenre: string | null
}

/** Personal numbers for the dashboard and profile, computed from the user's own library. */
export const computeStats = (entries: LibraryEntry[]): LibraryStats => {
	const watchedEntries = entries.filter(e => e.status === 'watched' || e.status === 'rewatch')
	const genreCounts = new Map<string, number>()
	for (const entry of watchedEntries) {
		for (const genre of entry.genres) genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1)
	}
	let topGenre: string | null = null
	let best = 0
	genreCounts.forEach((count, genre) => {
		if (count > best || (count === best && topGenre !== null && genre < topGenre)) {
			best = count
			topGenre = genre
		}
	})

	return {
		watched: watchedEntries.length,
		watchlist: entries.filter(e => e.status === 'want').length,
		watching: entries.filter(e => e.status === 'watching').length,
		favorites: entries.filter(e => e.favorite).length,
		minutesWatched: watchedEntries.reduce((sum, e) => sum + (e.runtime || 0), 0),
		topGenre,
	}
}

export const formatHours = (minutes: number) => {
	if (minutes <= 0) return '0 h'
	const hours = minutes / 60
	return hours < 10 ? `${Math.round(hours * 10) / 10} h` : `${Math.round(hours)} h`
}
