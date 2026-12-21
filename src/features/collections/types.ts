import { MovieSnapshot } from '@/features/movies/snapshot'
import { Timestamp } from 'firebase/firestore'

export const VISIBILITIES = ['public', 'unlisted', 'private'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const VISIBILITY_LABELS: Record<Visibility, { label: string; description: string }> = {
	public: { label: 'Public', description: 'Shown on your profile. Anyone can open it.' },
	unlisted: { label: 'Unlisted', description: 'Only people with the link can open it.' },
	private: { label: 'Private', description: 'Only you and your collaborators.' },
}

export const TITLE_MAX = 80
export const DESCRIPTION_MAX = 500
export const NOTE_MAX = 500
export const COLLABORATORS_MAX = 10
export const COVER_SIZE = 4

/** collections/{id}. Items live in collections/{id}/items/{movieId}. */
export interface Collection {
	id: string
	ownerUid: string
	ownerName: string
	ownerUsername: string | null
	title: string
	description: string
	visibility: Visibility
	collaborators: string[]
	itemCount: number
	/** Posters of the first four movies, kept on the collection so lists render without reading items. */
	coverPosters: string[]
	createdAt: Timestamp | null
	updatedAt: Timestamp | null
}

export type CollectionMovie = Pick<MovieSnapshot, 'movieId' | 'slug' | 'title' | 'year' | 'poster' | 'rating'>

export interface CollectionItem extends CollectionMovie {
	order: number
	note: string
	addedBy: string
	addedAt: Timestamp | null
}

export type Role = 'owner' | 'collaborator' | 'viewer'

export const roleIn = (collection: Pick<Collection, 'ownerUid' | 'collaborators'>, uid: string | undefined): Role => {
	if (!uid) return 'viewer'
	if (collection.ownerUid === uid) return 'owner'
	return collection.collaborators.includes(uid) ? 'collaborator' : 'viewer'
}

export const validateTitle = (title: string): string | null => {
	const length = title.trim().length
	if (!length) return 'Give the collection a name.'
	if (length > TITLE_MAX) return `Keep the name under ${TITLE_MAX} characters.`
	return null
}

/** Items sorted by their order, then the posters for the cover. */
export const sortItems = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order)

export const coverFrom = (items: { order: number; poster: string }[]) =>
	sortItems(items)
		.map(i => i.poster)
		.filter(Boolean)
		.slice(0, COVER_SIZE)

/** Swaps an item with its neighbour. Returns the two new order values, or null at either end. */
export const moveItem = <T extends { movieId: string; order: number }>(items: T[], movieId: string, direction: -1 | 1) => {
	const sorted = sortItems(items)
	const index = sorted.findIndex(i => i.movieId === movieId)
	const other = sorted[index + direction]
	if (index < 0 || !other) return null
	const current = sorted[index]
	// Equal orders (two items added in the same millisecond) still need to change places.
	const a = other.order === current.order ? current.order + direction : other.order
	return [
		{ movieId: current.movieId, order: a },
		{ movieId: other.movieId, order: current.order },
	]
}

export const collectionHref = (id: string) => `/c/${id}`
