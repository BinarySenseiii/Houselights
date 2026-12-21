import { onSnapshot } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { Activity, actorActivityQuery, recentActivityQuery } from './firestore'
import { chunk, mergeFeed } from './feed'
import { useSocial } from './SocialProvider'

const toActivity = (id: string, data: Partial<Activity>): Activity => ({
	...(data as Activity),
	image: data.image ?? '',
	rating: data.rating ?? null,
	actorUsername: data.actorUsername ?? null,
	id,
})

/** Activity from a set of people, live, newest first. Firestore `in` takes 30 ids, so it listens per chunk. */
export const useActivityOf = (uids: string[], perChunk = 30) => {
	const { blocked } = useSocial()
	const key = [...uids].sort().join(',')
	const [groups, setGroups] = useState<Record<number, Activity[]>>({})
	const [loading, setLoading] = useState(uids.length > 0)
	const [error, setError] = useState(false)

	useEffect(() => {
		const ids = key ? key.split(',') : []
		setGroups({})
		setError(false)
		if (!ids.length) {
			setLoading(false)
			return
		}
		setLoading(true)
		const chunks = chunk(ids)
		let pending = chunks.length
		const offs = chunks.map((part, i) =>
			onSnapshot(
				actorActivityQuery(part, perChunk),
				snap => {
					setGroups(g => ({ ...g, [i]: snap.docs.map(d => toActivity(d.id, d.data() as Partial<Activity>)) }))
					if (--pending <= 0) setLoading(false)
				},
				err => {
					console.error('Could not load activity', err)
					setError(true)
					setLoading(false)
				},
			),
		)
		return () => offs.forEach(off => off())
	}, [key, perChunk])

	const items = useMemo(() => mergeFeed(Object.values(groups), blocked), [groups, blocked])
	return { items, loading, error }
}

/** Everyone's latest activity, for "People to follow". */
export const useRecentActivity = (enabled: boolean) => {
	const [items, setItems] = useState<Activity[]>([])
	useEffect(() => {
		if (!enabled) return
		return onSnapshot(
			recentActivityQuery(),
			snap => setItems(snap.docs.map(d => toActivity(d.id, d.data() as Partial<Activity>))),
			err => console.error('Could not load recent activity', err),
		)
	}, [enabled])
	return items
}
