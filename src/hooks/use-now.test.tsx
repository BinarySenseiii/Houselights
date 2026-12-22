// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNow } from './use-now'

describe('useNow', () => {
	beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-21T20:00:00Z') }))
	afterEach(() => vi.useRealTimers())

	it('survives re-renders without looping, and ticks on its interval', () => {
		const { result, rerender } = renderHook(() => useNow(1000))
		const first = result.current
		expect(first).toBe(Date.parse('2026-12-21T20:00:00Z'))
		for (let i = 0; i < 5; i++) rerender()
		expect(result.current).toBe(first)
		act(() => vi.advanceTimersByTime(1000))
		expect(result.current).toBe(first! + 1000)
	})

	it('does not loop when the clock moves between renders', () => {
		// Real time moves on every call; a resubscribe on each render would reset the clock and re-render forever.
		let t = 1_000_000
		const spy = vi.spyOn(Date, 'now').mockImplementation(() => (t += 7))
		const { result, rerender } = renderHook(() => useNow(2000))
		expect(() => {
			for (let i = 0; i < 5; i++) rerender()
		}).not.toThrow()
		expect(typeof result.current).toBe('number')
		spy.mockRestore()
	})

	it('gives every component on the same interval the same time', () => {
		const a = renderHook(() => useNow(5000))
		const b = renderHook(() => useNow(5000))
		act(() => vi.advanceTimersByTime(5000))
		expect(a.result.current).toBe(b.result.current)
	})
})
