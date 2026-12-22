// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useSubscription } from './use-subscription'

/** A fake live source: records listeners per key and lets the test push values. */
const source = () => {
	const listeners = new Map<string, (v: number) => void>()
	return {
		listeners,
		subscribe: (key: string) => (emit: (v: number) => void) => {
			listeners.set(key, emit)
			return () => listeners.delete(key)
		},
	}
}

describe('useSubscription', () => {
	it('is undefined until the source delivers, then follows it', () => {
		const s = source()
		const { result } = renderHook(() => useSubscription('a', s.subscribe('a')))
		expect(result.current).toBeUndefined()
		act(() => s.listeners.get('a')!(1))
		expect(result.current).toBe(1)
		act(() => s.listeners.get('a')!(2))
		expect(result.current).toBe(2)
	})

	it('never shows the previous key’s value after the key changes, and unsubscribes from it', () => {
		const s = source()
		const { result, rerender } = renderHook(({ k }) => useSubscription(k, s.subscribe(k)), { initialProps: { k: 'a' } })
		act(() => s.listeners.get('a')!(1))
		rerender({ k: 'b' })
		expect(result.current).toBeUndefined()
		expect(s.listeners.has('a')).toBe(false)
		act(() => s.listeners.get('b')!(5))
		expect(result.current).toBe(5)
	})

	it('does nothing for a null key', () => {
		const s = source()
		const { result } = renderHook(() => useSubscription<number>(null, s.subscribe('x')))
		expect(result.current).toBeUndefined()
		expect(s.listeners.size).toBe(0)
	})
})
