import { useAuth } from '@/features/auth/AuthProvider'
import { profileDoc } from '@/features/profile/firestore'
import { Profile } from '@/features/profile/types'
import { useQueries } from '@tanstack/react-query'
import { DocumentData, Query, getDoc, onSnapshot } from 'firebase/firestore'
import ms from 'ms'
import { useEffect, useState } from 'react'
import { ChatMessage, Night, Pick, messagesQuery, myInvitesQuery, myNightsQuery, nightDoc, picksRef, votesRef } from './firestore'

const toNight = (id: string, d: DocumentData): Night => ({
	id,
	hostUid: d.hostUid,
	hostName: d.hostName ?? 'Host',
	title: d.title ?? 'Movie night',
	description: d.description ?? '',
	scheduledAt: d.scheduledAt ?? null,
	members: d.members ?? [],
	invited: d.invited ?? [],
	picked: d.picked ?? null,
	inviteCode: typeof d.inviteCode === 'string' ? d.inviteCode : null,
	createdAt: d.createdAt ?? null,
	updatedAt: d.updatedAt ?? null,
})

/** A live list from a query, with loading and error states. `key` names the query; it reconnects when the key changes. */
const useLive = <T,>(key: string | null, q: Query | null, map: (id: string, d: DocumentData) => T, label: string) => {
	const [items, setItems] = useState<T[]>([])
	const [loading, setLoading] = useState(!!q)
	const [error, setError] = useState(false)
	useEffect(() => {
		if (!q) {
			setItems([])
			setLoading(false)
			return
		}
		setLoading(true)
		return onSnapshot(
			q,
			snap => {
				setItems(snap.docs.map(d => map(d.id, d.data())))
				setError(false)
				setLoading(false)
			},
			err => {
				console.error(`Could not load ${label}`, err)
				setError(true)
				setLoading(false)
			},
		)
		// The query object is rebuilt each render, so the key stands in for it.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key])
	return { items, loading, error }
}

export const useMyNights = () => {
	const { user } = useAuth()
	const nights = useLive(user ? `nights-${user.uid}` : null, user ? myNightsQuery(user.uid) : null, toNight, 'movie nights')
	const invites = useLive(user ? `invites-${user.uid}` : null, user ? myInvitesQuery(user.uid) : null, toNight, 'invites')
	return { nights: nights.items, invites: invites.items, loading: nights.loading || invites.loading, error: nights.error || invites.error }
}

type NightState = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; night: Night }

export const useNight = (id?: string) => {
	const [state, setState] = useState<NightState>({ status: 'loading' })
	useEffect(() => {
		if (!id) return
		setState({ status: 'loading' })
		return onSnapshot(
			nightDoc(id),
			snap => setState(snap.exists() ? { status: 'ready', night: toNight(snap.id, snap.data()) } : { status: 'missing' }),
			// Not a member (or signed out): the rules refuse the read, which looks the same as missing.
			() => setState({ status: 'missing' }),
		)
	}, [id])
	return state
}

export const useNightParts = (id: string | undefined, enabled: boolean) => {
	const on = !!id && enabled
	const picks = useLive(on ? `picks-${id}` : null, on ? picksRef(id as string) : null, (pid, d) => ({ ...(d as Pick), tmdbId: pid }), `picks-${id}`)
	const votes = useLive(on ? `votes-${id}` : null, on ? votesRef(id as string) : null, (uid, d) => ({ uid, tmdbId: String(d.tmdbId) }), `votes-${id}`)
	const messages = useLive(on ? `messages-${id}` : null, on ? messagesQuery(id as string) : null, (mid, d) => ({ ...(d as ChatMessage), id: mid }), `messages-${id}`)
	return { picks: picks.items, votes: votes.items, messages: messages.items, loading: picks.loading || votes.loading }
}

/** Public profiles for a list of uids, for names and photos. */
export const useProfiles = (uids: string[]) => {
	const results = useQueries({
		queries: uids.map(uid => ({
			queryKey: ['profile', uid],
			queryFn: async () => {
				const snap = await getDoc(profileDoc(uid))
				return snap.exists() ? ({ ...(snap.data() as Profile), uid } as Profile) : null
			},
			staleTime: ms('10m'),
		})),
	})
	return new Map(uids.map((uid, i) => [uid, results[i]?.data ?? null]))
}
