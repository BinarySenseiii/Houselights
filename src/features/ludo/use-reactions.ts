import { useAuth } from '@/features/auth/auth-provider'
import { actorFrom } from '@/features/notifications/notification-repository'
import { db } from '@/lib/firebase'
import { Timestamp, addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'

export const REACTIONS = ['😂', '😭', '🔥', '😮', '👏', '💀'] as const
export type ReactionEmoji = (typeof REACTIONS)[number]

export interface Reaction {
	id: string
	uid: string
	name: string
	emoji: string
	at: number
}

const SHOW_MS = 6000
const GAP_MS = 1200

export function useReactions(nightId: string, enabled: boolean) {
	const { user, profile } = useAuth()
	const [reactions, setReactions] = useState<Reaction[]>([])
	const lastSent = useRef(0)

	useEffect(() => {
		if (!enabled || !user) return
		const opened = Date.now()
		return onSnapshot(
			query(collection(db, 'nights', nightId, 'reactions'), orderBy('at', 'desc'), limit(12)),
			snap => {
				const fresh = snap.docs
					.map(d => {
						const data = d.data({ serverTimestamps: 'estimate' })
						return {
							id: d.id,
							uid: String(data.uid ?? ''),
							name: String(data.name ?? 'Someone'),
							emoji: String(data.emoji ?? ''),
							at: data.at instanceof Timestamp ? data.at.toMillis() : Date.now(),
						}
					})
					.filter(r => r.at >= opened - 1000 && Date.now() - r.at < SHOW_MS)
				setReactions(fresh)
			},
			err => console.error('Could not follow reactions', err),
		)
	}, [nightId, enabled, user])

	const send = useCallback(
		async (emoji: ReactionEmoji) => {
			if (!user || Date.now() - lastSent.current < GAP_MS) return false
			lastSent.current = Date.now()
			await addDoc(collection(db, 'nights', nightId, 'reactions'), {
				uid: user.uid,
				name: actorFrom(user, profile).name.slice(0, 50) || 'Someone',
				emoji,
				at: serverTimestamp(),
			})
			return true
		},
		[nightId, user, profile],
	)

	return { reactions, send }
}
