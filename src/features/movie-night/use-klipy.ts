import type { KlipyPage, KlipyResult, KlipyType } from '@/server/klipy'
import { auth } from '@/lib/firebase'
import { useInfiniteQuery } from '@tanstack/react-query'

export type { KlipyResult, KlipyType }

/** Why a search came back empty-handed, in words the picker can show. */
export type KlipyProblem = 'not-configured' | 'rate-limited' | 'signed-out' | 'unavailable'

export class KlipyRequestError extends Error {
	constructor(public problem: KlipyProblem) {
		super(problem)
	}
}

const fetchPage = async (type: KlipyType, q: string, page: number): Promise<KlipyPage> => {
	const user = auth.currentUser
	if (!user) throw new KlipyRequestError('signed-out')
	const token = await user.getIdToken()
	const params = new URLSearchParams({ type, page: String(page) })
	if (q.trim()) params.set('q', q.trim())
	const res = await fetch(`/api/klipy?${params}`, { headers: { authorization: `Bearer ${token}` } })
	if (res.ok) return (await res.json()) as KlipyPage
	if (res.status === 503) throw new KlipyRequestError('not-configured')
	if (res.status === 429) throw new KlipyRequestError('rate-limited')
	if (res.status === 401) throw new KlipyRequestError('signed-out')
	throw new KlipyRequestError('unavailable')
}

/** GIF or sticker results for a search (trending when q is empty), a page at a time. */
export const useKlipy = (type: KlipyType, q: string, enabled: boolean) =>
	useInfiniteQuery({
		queryKey: ['klipy', type, q.trim().toLowerCase()],
		queryFn: ({ pageParam }) => fetchPage(type, q, pageParam),
		initialPageParam: 1,
		getNextPageParam: (last: KlipyPage) => last.nextPage ?? undefined,
		enabled,
		staleTime: 5 * 60_000,
		retry: (count, err) => !(err instanceof KlipyRequestError && err.problem !== 'unavailable') && count < 1,
		refetchOnWindowFocus: false,
	})

export const problemText: Record<KlipyProblem, string> = {
	'not-configured': 'GIF and sticker search isn’t set up yet: the server needs a KLIPY_API_KEY.',
	'rate-limited': 'Search is busy right now. Try again in a few minutes.',
	'signed-out': 'Sign in to search.',
	unavailable: 'Couldn’t reach the GIF library. Try again.',
}
