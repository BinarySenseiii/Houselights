import { useSyncExternalStore } from 'react'

/** One shared clock per interval, so every component ticking at the same rate re-renders together. */
interface Clock {
	now: number
	subscribe: (listener: () => void) => () => void
	read: () => number
}

const clocks = new Map<number, Clock>()

const clockFor = (intervalMs: number): Clock => {
	const existing = clocks.get(intervalMs)
	if (existing) return existing
	const listeners = new Set<() => void>()
	let timer: ReturnType<typeof setInterval> | null = null
	const clock: Clock = {
		now: Date.now(),
		// Stable per interval: a new function each render would make React resubscribe on every render.
		subscribe: listener => {
			listeners.add(listener)
			if (!timer) {
				clock.now = Date.now()
				timer = setInterval(() => {
					clock.now = Date.now()
					listeners.forEach(l => l())
				}, intervalMs)
			}
			return () => {
				listeners.delete(listener)
				if (listeners.size === 0 && timer) {
					clearInterval(timer)
					timer = null
				}
			}
		},
		read: () => clock.now,
	}
	clocks.set(intervalMs, clock)
	return clock
}

const serverNow = () => null

/**
 * The current time, updated every `intervalMs`, shared by every component using the same interval.
 * Null on the server and during hydration, so nothing time-dependent is rendered there.
 */
export function useNow(intervalMs = 60_000): number | null {
	const clock = clockFor(intervalMs)
	return useSyncExternalStore(clock.subscribe, clock.read, serverNow)
}
