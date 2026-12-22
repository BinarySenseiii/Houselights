export const NIGHT_TITLE_MAX = 80
export const NIGHT_DESCRIPTION_MAX = 500
export const NIGHT_MEMBERS_MAX = 20
export const MESSAGE_MAX = 1000
export const PICKS_MAX = 30

export const validateNight = (title: string, description: string) => {
	const t = title.trim().length
	return {
		title:
			t < 1
				? 'Give the night a name.'
				: t > NIGHT_TITLE_MAX
					? `Keep the name under ${NIGHT_TITLE_MAX} characters.`
					: undefined,
		description:
			description.trim().length > NIGHT_DESCRIPTION_MAX
				? `Keep it under ${NIGHT_DESCRIPTION_MAX} characters.`
				: undefined,
	}
}

/** Votes per shortlisted movie. Votes for movies no longer on the list are ignored. */
export const tallyVotes = (pickIds: string[], votes: { tmdbId: string }[]) => {
	const counts = new Map(pickIds.map(id => [id, 0]))
	votes.forEach(v => counts.has(v.tmdbId) && counts.set(v.tmdbId, (counts.get(v.tmdbId) ?? 0) + 1))
	return counts
}

/** The most-voted movies; more than one when there's a tie, none when nobody has voted. */
export const leaders = (counts: Map<string, number>) => {
	const top = Math.max(0, ...Array.from(counts.values()))
	return top === 0
		? []
		: Array.from(counts.entries())
				.filter(([, n]) => n === top)
				.map(([id]) => id)
}

/** A random element, with the random source injectable for tests. */
export const pickRandom = <T>(items: T[], random = Math.random): T | null =>
	items.length ? items[Math.floor(random() * items.length)] : null

/** The evening start the form suggests once someone picks a day without a time. */
export const DEFAULT_NIGHT_TIME = '20:00'

/** A date split into the form's day picker value and its "HH:mm" time field, in local time. */
export const splitDateTime = (date: Date | null): { day: Date | null; time: string } => {
	if (!date) return { day: null, time: '' }
	const pad = (n: number) => String(n).padStart(2, '0')
	return {
		day: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
		time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
	}
}

/** Joins the picked day and an "HH:mm" time into one local date. No day means no date; no time means the default start. */
export const combineDateTime = (day: Date | null, time: string): Date | null => {
	if (!day) return null
	const match = /^(\d{1,2}):(\d{2})/.exec(time || DEFAULT_NIGHT_TIME)
	const [hours, minutes] = match ? [Number(match[1]), Number(match[2])] : [20, 0]
	if (hours > 23 || minutes > 59) return null
	return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes)
}

export type NightPhase = 'planning' | 'upcoming' | 'past'

/** Past once the scheduled time is more than four hours gone; undated nights are still being planned. */
export const phaseOf = (scheduledAt: Date | null, now = new Date()): NightPhase => {
	if (!scheduledAt) return 'planning'
	return scheduledAt.getTime() + 4 * 3_600_000 < now.getTime() ? 'past' : 'upcoming'
}

export const formatWhen = (date: Date) =>
	date.toLocaleString(undefined, {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		hour: 'numeric',
		minute: '2-digit',
	})
