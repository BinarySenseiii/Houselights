/** @username, as usernames are allowed: 3–20 lowercase letters, digits or underscores. */
export const MENTION = /(^|[^a-z0-9_@])@([a-z0-9_]{3,20})(?![a-z0-9_])/gi

/** Usernames mentioned in a text, lowercased, de-duplicated, at most `max`. */
export const extractMentions = (text: string, max = 10): string[] => {
	const found: string[] = []
	for (const match of Array.from(text.matchAll(MENTION))) {
		const name = match[2].toLowerCase()
		if (!found.includes(name)) found.push(name)
		if (found.length >= max) break
	}
	return found
}

export type Segment = { type: 'text'; value: string } | { type: 'mention'; username: string; value: string }

/** Splits text into plain runs and @mentions, so mentions can render as profile links. */
export const segmentMentions = (text: string): Segment[] => {
	const segments: Segment[] = []
	let last = 0
	for (const match of Array.from(text.matchAll(MENTION))) {
		const start = (match.index ?? 0) + match[1].length
		if (start > last) segments.push({ type: 'text', value: text.slice(last, start) })
		const value = `@${match[2]}`
		segments.push({ type: 'mention', username: match[2].toLowerCase(), value })
		last = start + value.length
	}
	if (last < text.length) segments.push({ type: 'text', value: text.slice(last) })
	return segments
}
