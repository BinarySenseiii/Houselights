import { MovieSnapshot } from '@/features/movies/snapshot'
import { Timestamp } from 'firebase/firestore'

export const LIBRARY_STATUSES = ['want', 'watching', 'watched', 'rewatch'] as const
export type LibraryStatus = (typeof LIBRARY_STATUSES)[number]

export const STATUS_LABELS: Record<LibraryStatus, string> = {
	want: 'Want to watch',
	watching: 'Watching',
	watched: 'Watched',
	rewatch: 'Plan to rewatch',
}

/** One document per user per movie: users/{uid}/library/{movieId}. The id makes duplicates impossible. */
export interface LibraryEntry extends MovieSnapshot {
	status: LibraryStatus | null
	favorite: boolean
	/** Personal rating, 1–10. Set in Phase 2 with reviews. */
	userRating: number | null
	addedAt: Timestamp | null
	updatedAt: Timestamp | null
	watchedAt: Timestamp | null
}

/** users/{uid}/views/{movieId}: recently opened movie pages. */
export interface ViewEntry extends MovieSnapshot {
	viewedAt: Timestamp | null
}

export type LibraryShelf = LibraryStatus | 'favorites'

export const isListed = (entry: Pick<LibraryEntry, 'status' | 'favorite'> | undefined) =>
	!!entry && (entry.status !== null || entry.favorite)
