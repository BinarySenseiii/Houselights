import { LibraryEntry } from '@/features/library/types'
import { libraryCollection } from '@/features/library/firestore'
import { onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { profileDoc, resolveUsername } from './firestore'
import { Profile } from './types'

type State =
	| { status: 'loading' }
	| { status: 'not-found' }
	| { status: 'ready'; profile: Profile }

/** Looks a profile up by username and keeps it live. */
export const useProfileByUsername = (username: string | undefined) => {
	const [state, setState] = useState<State>({ status: 'loading' })

	useEffect(() => {
		if (!username) return
		let unsubscribe = () => {}
		let cancelled = false
		setState({ status: 'loading' })
		resolveUsername(username)
			.then(uid => {
				if (cancelled) return
				if (!uid) return setState({ status: 'not-found' })
				unsubscribe = onSnapshot(
					profileDoc(uid),
					snap =>
						setState(
							snap.exists()
								? { status: 'ready', profile: { ...(snap.data() as Profile), uid } }
								: { status: 'not-found' },
						),
					() => setState({ status: 'not-found' }),
				)
			})
			.catch(() => !cancelled && setState({ status: 'not-found' }))
		return () => {
			cancelled = true
			unsubscribe()
		}
	}, [username])

	return state
}

/** Another user's library. Security rules allow it only when their profile is public. */
export const usePublicLibrary = (uid: string | undefined, enabled: boolean) => {
	const [entries, setEntries] = useState<LibraryEntry[]>([])
	const [loading, setLoading] = useState(enabled)

	useEffect(() => {
		if (!uid || !enabled) {
			setEntries([])
			setLoading(false)
			return
		}
		setLoading(true)
		return onSnapshot(
			libraryCollection(uid),
			snap => {
				setEntries(snap.docs.map(d => ({ ...(d.data() as LibraryEntry), movieId: d.id })))
				setLoading(false)
			},
			() => {
				setEntries([])
				setLoading(false)
			},
		)
	}, [uid, enabled])

	return { entries, loading }
}
