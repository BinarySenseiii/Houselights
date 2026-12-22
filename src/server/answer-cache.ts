export const createAnswerCache = ({ max, ttlMs }: { max: number; ttlMs: number }) => {
	const entries = new Map<string, { answer: string; until: number }>()
	return {
		get(key: string, now = Date.now()) {
			const hit = entries.get(key)
			if (!hit) return null
			if (hit.until <= now) {
				entries.delete(key)
				return null
			}
			entries.delete(key)
			entries.set(key, hit)
			return hit.answer
		},
		set(key: string, answer: string, now = Date.now()) {
			entries.delete(key)
			entries.set(key, { answer, until: now + ttlMs })
			while (entries.size > max) {
				const oldest = entries.keys().next().value
				if (oldest === undefined) break
				entries.delete(oldest)
			}
		},
	}
}

export const keepingText = (
	stream: ReadableStream<Uint8Array>,
	onComplete: (text: string) => void,
): ReadableStream<Uint8Array> => {
	const decoder = new TextDecoder()
	let text = ''
	return stream.pipeThrough(
		new TransformStream<Uint8Array, Uint8Array>({
			transform(chunk, controller) {
				text += decoder.decode(chunk, { stream: true })
				controller.enqueue(chunk)
			},
			flush() {
				text += decoder.decode()
				if (text.trim()) onComplete(text)
			},
		}),
	)
}
