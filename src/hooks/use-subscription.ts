import { useEffect, useRef, useState } from 'react'

/**
 * Subscribes to a live source (a Firestore listener, say) named by `key`, and returns its latest value.
 * Returns undefined while the current key hasn't delivered yet, so a new key never shows the old key's
 * data. A null key means "nothing to subscribe to" and also returns undefined.
 *
 * `subscribe` may be a new function each render; only a change of key resubscribes.
 */
export function useSubscription<T>(
	key: string | null,
	subscribe: (emit: (value: T) => void) => () => void,
): T | undefined {
	const [latest, setLatest] = useState<{ key: string; value: T } | null>(null)
	const subscribeRef = useRef(subscribe)
	useEffect(() => {
		subscribeRef.current = subscribe
	})
	useEffect(() => {
		if (key === null) return
		return subscribeRef.current(value => setLatest({ key, value }))
	}, [key])
	return latest !== null && latest.key === key ? latest.value : undefined
}
