import { useAuth } from '@/features/auth/AuthProvider'
import { MovieSnapshot, movieHref } from '@/features/movies/snapshot'
import { publishActivity } from '@/features/social/firestore'
import { onSnapshot } from 'firebase/firestore'
import React, { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { libraryCollection, saveLibraryEntry } from './firestore'
import { LibraryEntry, LibraryStatus, STATUS_LABELS } from './types'

interface LibraryContextValue {
	entries: LibraryEntry[]
	byId: Map<string, LibraryEntry>
	loading: boolean
	setStatus: (movie: MovieSnapshot, status: LibraryStatus | null) => Promise<void>
	toggleFavorite: (movie: MovieSnapshot) => Promise<void>
}

const LibraryContext = createContext<LibraryContextValue | null>(null)

/** One live listener on the signed-in user's library, shared by every poster and page. */
export const LibraryProvider = ({ children }: { children: ReactNode }) => {
	const { user, profile, signIn } = useAuth()
	const [entries, setEntries] = useState<LibraryEntry[]>([])
	const [loading, setLoading] = useState(false)

	useEffect(() => {
		if (!user) {
			setEntries([])
			return
		}
		setLoading(true)
		return onSnapshot(
			libraryCollection(user.uid),
			snap => {
				setEntries(snap.docs.map(d => ({ ...(d.data() as LibraryEntry), movieId: d.id })))
				setLoading(false)
			},
			error => {
				console.error('Could not load the library', error)
				setLoading(false)
			},
		)
	}, [user])

	const byId = useMemo(() => new Map(entries.map(e => [e.movieId, e])), [entries])

	const setStatus = useCallback(
		async (movie: MovieSnapshot, status: LibraryStatus | null) => {
			if (!user) {
				toast('Sign in to keep a watchlist.')
				return signIn()
			}
			const existing = byId.get(movie.movieId)
			try {
				await saveLibraryEntry(user.uid, movie, { status, favorite: existing?.favorite ?? false }, existing)
				toast.success(status ? `${STATUS_LABELS[status]}: ${movie.title}` : `Removed ${movie.title} from your lists`)
				if (status === 'watched' && existing?.status !== 'watched')
					publishActivity(user, profile, { type: 'watched', subject: movie.title, image: movie.poster, href: movieHref(movie) })
			} catch (error) {
				console.error(error)
				toast.error('Could not update your library. Try again.')
			}
		},
		[user, profile, byId, signIn],
	)

	const toggleFavorite = useCallback(
		async (movie: MovieSnapshot) => {
			if (!user) {
				toast('Sign in to save favourites.')
				return signIn()
			}
			const existing = byId.get(movie.movieId)
			const favorite = !existing?.favorite
			try {
				await saveLibraryEntry(user.uid, movie, { status: existing?.status ?? null, favorite }, existing)
				toast.success(favorite ? `Added ${movie.title} to favourites` : `Removed ${movie.title} from favourites`)
				if (favorite) publishActivity(user, profile, { type: 'favorite', subject: movie.title, image: movie.poster, href: movieHref(movie) })
			} catch (error) {
				console.error(error)
				toast.error('Could not update your favourites. Try again.')
			}
		},
		[user, profile, byId, signIn],
	)

	const value = useMemo(
		() => ({ entries, byId, loading, setStatus, toggleFavorite }),
		[entries, byId, loading, setStatus, toggleFavorite],
	)
	return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export const useLibrary = () => {
	const context = useContext(LibraryContext)
	if (!context) throw new Error('useLibrary must be used inside <LibraryProvider>')
	return context
}
