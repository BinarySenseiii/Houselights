import { MovieSnapshot } from '@/features/movies/snapshot'
import { db } from '@/services/firebase'
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { LibraryEntry, LibraryStatus } from './types'

export const libraryCollection = (uid: string) => collection(db, 'users', uid, 'library')
export const libraryDoc = (uid: string, movieId: string) => doc(db, 'users', uid, 'library', movieId)
export const viewsCollection = (uid: string) => collection(db, 'users', uid, 'views')
const viewDoc = (uid: string, movieId: string) => doc(db, 'users', uid, 'views', movieId)

const snapshotFields = (movie: MovieSnapshot): MovieSnapshot => ({
	movieId: movie.movieId,
	slug: movie.slug,
	title: movie.title,
	year: movie.year,
	poster: movie.poster,
	backdrop: movie.backdrop,
	genres: movie.genres.slice(0, 8),
	runtime: movie.runtime,
	language: movie.language,
	rating: movie.rating,
})

/**
 * Writes the next state of a library entry. An entry with no status and no favourite is deleted,
 * so the library only ever holds movies the user actually listed.
 */
export const saveLibraryEntry = async (
	uid: string,
	movie: MovieSnapshot,
	next: { status: LibraryStatus | null; favorite: boolean },
	existing?: LibraryEntry,
) => {
	const ref = libraryDoc(uid, movie.movieId)
	if (next.status === null && !next.favorite) {
		await deleteDoc(ref)
		return
	}
	const becameWatched = next.status === 'watched' && existing?.status !== 'watched'
	await setDoc(
		ref,
		{
			...snapshotFields(movie),
			status: next.status,
			favorite: next.favorite,
			userRating: existing?.userRating ?? null,
			addedAt: existing?.addedAt ?? serverTimestamp(),
			updatedAt: serverTimestamp(),
			watchedAt: becameWatched ? serverTimestamp() : existing?.watchedAt ?? null,
		},
		{ merge: false },
	)
}

export const recordView = (uid: string, movie: MovieSnapshot) =>
	setDoc(viewDoc(uid, movie.movieId), { ...snapshotFields(movie), viewedAt: serverTimestamp() })
