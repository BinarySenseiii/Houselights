export const createRateLimiter = ({ limit, windowMs }: { limit: number; windowMs: number }) => {
	const hits = new Map<string, number[]>()
	return (key: string, now = Date.now()) => {
		const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs)
		if (recent.length >= limit) {
			hits.set(key, recent)
			return false
		}
		recent.push(now)
		hits.set(key, recent)
		if (hits.size > 1000) for (const [k, times] of hits) if (times.every(t => now - t >= windowMs)) hits.delete(k)
		return true
	}
}
