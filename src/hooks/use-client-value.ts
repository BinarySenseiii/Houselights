import { useSyncExternalStore } from 'react'

const never = () => () => undefined

export function useClientValue<T>(read: () => T, serverValue: T): T {
	return useSyncExternalStore(never, read, () => serverValue)
}
