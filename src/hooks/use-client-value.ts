import { useSyncExternalStore } from 'react'

const never = () => () => undefined

/**
 * A value only the browser knows (a feature check, a stored flag), read during render without an effect.
 * The server, and the first hydration pass, get `serverValue`. `read` must return a primitive or a
 * stable reference, and is not re-run unless the component re-renders.
 */
export function useClientValue<T>(read: () => T, serverValue: T): T {
	return useSyncExternalStore(never, read, () => serverValue)
}
