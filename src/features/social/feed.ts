/** Firestore `in` queries take at most 30 values, so following lists are queried in chunks. */
export const IN_LIMIT = 30

export const chunk = <T>(items: T[], size = IN_LIMIT): T[][] => {
	const out: T[][] = []
	for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
	return out
}

interface Timed {
	id: string
	actorUid: string
	createdAt: { toMillis(): number } | null
}

/** Merges per-chunk results newest first, drops duplicates and anyone blocked, and keeps `limit`. */
export const mergeFeed = <T extends Timed>(groups: T[][], blocked: Set<string>, limit = 50): T[] => {
	const seen = new Set<string>()
	return groups
		.flat()
		.filter(item => {
			if (seen.has(item.id) || blocked.has(item.actorUid)) return false
			seen.add(item.id)
			return true
		})
		.sort((a, b) => (b.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER) - (a.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER))
		.slice(0, limit)
}

/** People who were active lately, for "People to follow": not you, not already followed, not blocked. */
export const suggestActors = <T extends { actorUid: string }>(
	items: T[],
	exclude: Set<string>,
	max = 6,
): T[] => {
	const seen = new Set<string>()
	const out: T[] = []
	for (const item of items) {
		if (exclude.has(item.actorUid) || seen.has(item.actorUid)) continue
		seen.add(item.actorUid)
		out.push(item)
		if (out.length >= max) break
	}
	return out
}
