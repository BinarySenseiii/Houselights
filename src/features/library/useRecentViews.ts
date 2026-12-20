import { limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { viewsCollection } from './firestore'
import { ViewEntry } from './types'

/** The user's most recently opened movie pages, newest first. */
export const useRecentViews = (uid: string | undefined, max = 20) => {
	const [views, setViews] = useState<ViewEntry[]>([])
	const [loading, setLoading] = useState(!!uid)

	useEffect(() => {
		if (!uid) {
			setViews([])
			setLoading(false)
			return
		}
		setLoading(true)
		return onSnapshot(
			query(viewsCollection(uid), orderBy('viewedAt', 'desc'), limit(max)),
			snap => {
				setViews(snap.docs.map(d => ({ ...(d.data() as ViewEntry), movieId: d.id })))
				setLoading(false)
			},
			error => {
				console.error('Could not load recently viewed movies', error)
				setLoading(false)
			},
		)
	}, [uid, max])

	return { views, loading }
}
