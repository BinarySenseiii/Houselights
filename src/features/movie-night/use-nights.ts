import { useAuth } from '@/features/auth/auth-provider'
import { useSubscription } from '@/hooks/use-subscription'
import { profileDoc } from '@/features/profile/profile-repository'
import { type Profile } from '@/features/profile/profile'
import { useQueries } from '@tanstack/react-query'
import { type DocumentData, type Query, getDoc, onSnapshot } from 'firebase/firestore'
import {
	type ChatMessage,
	type Night,
	type Pick,
	messagesQuery,
	myInvitesQuery,
	myNightsQuery,
	nightDoc,
	picksRef,
	votesRef,
} from './night-repository'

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

const NO_ITEMS: never[] = []

/** A live list from a query, with loading and error states. `key` names the query; it reconnects when the key changes. */
const useLive = <T>(key: string | null, q: Query | null, map: (id: string, d: DocumentData) => T, label: string) => {
	const value = useSubscription<{ items: T[]; error: boolean }>(key, emit =>
		onSnapshot(
			q as Query,
			snap => emit({ items: snap.docs.map(d => map(d.id, d.data())), error: false }),
			err => {
				console.error(`Could not load ${label}`, err)
				emit({ items: NO_ITEMS, error: true })
			},
		),
	)
	return {
		items: value?.items ?? (NO_ITEMS as T[]),
		loading: key !== null && value === undefined,
		error: value?.error ?? false,
	}
}

export const useMyNights = () => {
	const { user } = useAuth()
	const nights = useLive(
		user ? `nights-${user.uid}` : null,
		user ? myNightsQuery(user.uid) : null,
		toNight,
		'movie nights',
	)
	const invites = useLive(
		user ? `invites-${user.uid}` : null,
		user ? myInvitesQuery(user.uid) : null,
		toNight,
		'invites',
	)
	return {
		nights: nights.items,
		invites: invites.items,
		loading: nights.loading || invites.loading,
		error: nights.error || invites.error,
	}
}

type NightState = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; night: Night }

const LOADING: NightState = { status: 'loading' }

export const useNight = (id?: string): NightState =>
	useSubscription<NightState>(id ?? null, emit =>
		onSnapshot(
			nightDoc(id as string),
			snap => emit(snap.exists() ? { status: 'ready', night: toNight(snap.id, snap.data()) } : { status: 'missing' }),
			// Not a member (or signed out): the rules refuse the read, which looks the same as missing.
			() => emit({ status: 'missing' }),
		),
	) ?? LOADING

export const useNightParts = (id: string | undefined, enabled: boolean) => {
	const on = !!id && enabled
	const picks = useLive(
		on ? `picks-${id}` : null,
		on ? picksRef(id as string) : null,
		(pid, d) => ({ ...(d as Pick), tmdbId: pid }),
		`picks-${id}`,
	)
	const votes = useLive(
		on ? `votes-${id}` : null,
		on ? votesRef(id as string) : null,
		(uid, d) => ({ uid, tmdbId: String(d.tmdbId) }),
		`votes-${id}`,
	)
	const messages = useLive(
		on ? `messages-${id}` : null,
		on ? messagesQuery(id as string) : null,
		(mid, d) => ({ ...(d as ChatMessage), id: mid }),
		`messages-${id}`,
	)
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
			staleTime: 10 * 60_000,
		})),
	})
	return new Map(uids.map((uid, i) => [uid, results[i]?.data ?? null]))
}
