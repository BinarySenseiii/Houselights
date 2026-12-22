import { phaseOf } from './logic'
import { type Night } from './night-repository'

export function groupNights(nights: Night[], now = new Date()) {
	const time = (n: Night) => n.scheduledAt?.toMillis() ?? 0
	const phase = (n: Night) => phaseOf(n.scheduledAt?.toDate() ?? null, now)
	return {
		upcoming: nights.filter(n => phase(n) === 'upcoming').sort((a, b) => time(a) - time(b)),
		planning: nights
			.filter(n => phase(n) === 'planning')
			.sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)),
		past: nights.filter(n => phase(n) === 'past').sort((a, b) => time(b) - time(a)),
	}
}
