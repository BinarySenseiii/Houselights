export const REVIEW_SORTS = [
	{ value: 'newest', label: 'Newest' },
	{ value: 'liked', label: 'Most liked' },
	{ value: 'helpful', label: 'Most helpful' },
	{ value: 'highest', label: 'Highest rated' },
	{ value: 'lowest', label: 'Lowest rated' },
	{ value: 'oldest', label: 'Oldest' },
] as const
export type ReviewSort = (typeof REVIEW_SORTS)[number]['value']

interface Sortable {
	createdAt: { toMillis(): number } | null
	rating: number | null
	likeCount?: number
	helpfulCount?: number
}

/** A review still being written has no server time yet; treat it as the newest. */
const time = (r: Sortable) => r.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER

export const sortReviews = <T extends Sortable>(reviews: T[], sort: ReviewSort): T[] => {
	const newest = (a: T, b: T) => time(b) - time(a)
	const by = {
		newest,
		oldest: (a: T, b: T) => time(a) - time(b),
		liked: (a: T, b: T) => (b.likeCount ?? 0) - (a.likeCount ?? 0) || newest(a, b),
		helpful: (a: T, b: T) => (b.helpfulCount ?? 0) - (a.helpfulCount ?? 0) || newest(a, b),
		highest: (a: T, b: T) => (b.rating ?? 0) - (a.rating ?? 0) || newest(a, b),
		lowest: (a: T, b: T) => (a.rating ?? 11) - (b.rating ?? 11) || newest(a, b),
	}[sort]
	return [...reviews].sort(by)
}

export interface ThreadNode<T> {
	reply: T
	children: T[]
}

/**
 * Replies are two levels deep: replies to the review, and replies to those replies. A reply to a
 * second-level reply joins the same thread, so the layout never keeps indenting.
 */
export const buildThreads = <T extends { id: string; parentId: string | null; createdAt: { toMillis(): number } | null }>(
	replies: T[],
): ThreadNode<T>[] => {
	const byTime = [...replies].sort((a, b) => time(a as never) - time(b as never))
	const byId = new Map(byTime.map(r => [r.id, r]))
	const rootOf = (r: T): string => {
		let current = r
		const seen = new Set<string>()
		while (current.parentId && byId.has(current.parentId) && !seen.has(current.id)) {
			seen.add(current.id)
			current = byId.get(current.parentId) as T
		}
		return current.id
	}
	const threads = new Map<string, ThreadNode<T>>()
	byTime.forEach(r => {
		if (!r.parentId || !byId.has(r.parentId)) threads.set(r.id, { reply: r, children: [] })
	})
	byTime.forEach(r => {
		if (r.parentId && byId.has(r.parentId)) threads.get(rootOf(r))?.children.push(r)
	})
	return Array.from(threads.values())
}

export const averageRating = (ratings: (number | null | undefined)[]) => {
	const valid = ratings.filter((r): r is number => typeof r === 'number' && r >= 1 && r <= 10)
	if (!valid.length) return { average: null, count: 0 }
	return { average: Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10, count: valid.length }
}
