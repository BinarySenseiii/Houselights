import { useEffect, useRef, useState } from 'react'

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
