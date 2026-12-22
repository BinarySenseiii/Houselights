import { useSyncExternalStore } from 'react'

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

export function useNow(intervalMs = 60_000): number | null {
	const clock = clockFor(intervalMs)
	return useSyncExternalStore(clock.subscribe, clock.read, serverNow)
}
