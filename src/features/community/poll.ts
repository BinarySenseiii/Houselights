export const POLL_MIN = 2
export const POLL_MAX = 6
export const OPTION_MAX = 80
export const TITLE_MIN = 5
export const TITLE_MAX = 120
export const BODY_MAX = 5000
export const COMMENT_MAX = 2000

export interface PollResult {
	option: string
	votes: number
	/** Whole percentages that add up to exactly 100 (largest remainder), or all 0 with no votes. */
	percent: number
}

export const tallyPoll = (options: string[], counts: number[]): PollResult[] => {
	const total = counts.reduce((a, b) => a + b, 0)
	if (!total) return options.map(option => ({ option, votes: 0, percent: 0 }))
	const raw = counts.map(c => (c / total) * 100)
	const floored = raw.map(Math.floor)
	let left = 100 - floored.reduce((a, b) => a + b, 0)
	const order = raw.map((r, i) => ({ i, rest: r - Math.floor(r) })).sort((a, b) => b.rest - a.rest)
	for (const { i } of order) {
		if (left <= 0) break
		floored[i] += 1
		left -= 1
	}
	return options.map((option, i) => ({ option, votes: counts[i] ?? 0, percent: floored[i] }))
}

/** Clean poll options: trimmed, non-empty, unique (case-insensitive). Returns an error message or the list. */
export const cleanPollOptions = (options: string[]): { options: string[]; error: string | null } => {
	const seen = new Set<string>()
	const cleaned = options
		.map(o => o.trim())
		.filter(o => {
			const key = o.toLowerCase()
			if (!o || seen.has(key)) return false
			seen.add(key)
			return true
		})
	if (cleaned.length < POLL_MIN) return { options: cleaned, error: `Give the poll at least ${POLL_MIN} different options.` }
	if (cleaned.length > POLL_MAX) return { options: cleaned, error: `A poll can have up to ${POLL_MAX} options.` }
	if (cleaned.some(o => o.length > OPTION_MAX)) return { options: cleaned, error: `Keep each option under ${OPTION_MAX} characters.` }
	return { options: cleaned, error: null }
}

export const titleError = (title: string) => {
	const t = title.trim().length
	if (t < TITLE_MIN) return `Write a title of at least ${TITLE_MIN} characters.`
	if (t > TITLE_MAX) return `Keep the title under ${TITLE_MAX} characters.`
	return undefined
}

export const bodyError = (body: string) => {
	const b = body.trim().length
	if (b < 1) return 'Say a little more to start the conversation.'
	if (b > BODY_MAX) return `Keep it under ${BODY_MAX} characters.`
	return undefined
}

/** First problem, for callers that show one message. */
export const validateDiscussion = (title: string, body: string) => {
	const t = titleError(title)
	if (t) return { field: 'title' as const, error: t }
	const b = bodyError(body)
	if (b) return { field: 'body' as const, error: b }
	return null
}
