import { useCallback, useSyncExternalStore } from 'react'

export type LudoSound = 'dice' | 'step' | 'capture' | 'home' | 'win' | 'join' | 'turn' | 'nope'

const KEY = 'houselights.ludo.sound'
const VOLUME = 0.12
const listeners = new Set<() => void>()

const readPreference = () => {
	try {
		return localStorage.getItem(KEY) !== 'off'
	} catch {
		return true
	}
}

export function useSoundPreference() {
	const on = useSyncExternalStore(
		listener => {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		readPreference,
		() => true,
	)
	const set = useCallback((value: boolean) => {
		try {
			localStorage.setItem(KEY, value ? 'on' : 'off')
		} catch {}
		listeners.forEach(l => l())
	}, [])
	return [on, set] as const
}

let audio: AudioContext | null = null

const context = () => {
	if (typeof window === 'undefined') return null
	const Ctor =
		window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
	if (!Ctor) return null
	audio ??= new Ctor()
	if (audio.state === 'suspended') audio.resume().catch(() => undefined)
	return audio
}

const tone = (
	ctx: AudioContext,
	out: AudioNode,
	{
		type = 'sine',
		from,
		to = from,
		start = 0,
		length,
		peak = 1,
	}: {
		type?: OscillatorType
		from: number
		to?: number
		start?: number
		length: number
		peak?: number
	},
) => {
	const t = ctx.currentTime + start
	const osc = ctx.createOscillator()
	const gain = ctx.createGain()
	osc.type = type
	osc.frequency.setValueAtTime(from, t)
	osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + length)
	gain.gain.setValueAtTime(0.0001, t)
	gain.gain.exponentialRampToValueAtTime(peak, t + 0.01)
	gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
	osc.connect(gain).connect(out)
	osc.start(t)
	osc.stop(t + length + 0.02)
}

const rattle = (ctx: AudioContext, out: AudioNode) => {
	for (let i = 0; i < 7; i++) {
		const t = ctx.currentTime + i * 0.07 + Math.random() * 0.02
		const length = 0.04
		const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate)
		const data = buffer.getChannelData(0)
		for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / data.length)
		const src = ctx.createBufferSource()
		const filter = ctx.createBiquadFilter()
		const gain = ctx.createGain()
		src.buffer = buffer
		filter.type = 'bandpass'
		filter.frequency.value = 1800 + Math.random() * 1400
		gain.gain.value = 0.9 - i * 0.08
		src.connect(filter).connect(gain).connect(out)
		src.start(t)
	}
}

export const playLudoSound = (sound: LudoSound) => {
	const ctx = context()
	if (!ctx) return
	const out = ctx.createGain()
	out.gain.value = VOLUME
	out.connect(ctx.destination)
	switch (sound) {
		case 'dice':
			return rattle(ctx, out)
		case 'step':
			return tone(ctx, out, { from: 660, to: 520, length: 0.05, peak: 0.5 })
		case 'capture':
			tone(ctx, out, { type: 'sawtooth', from: 520, to: 110, length: 0.32, peak: 0.35 })
			return tone(ctx, out, { from: 180, to: 60, start: 0.05, length: 0.3, peak: 0.6 })
		case 'home':
			return [523, 659, 784].forEach((f, i) =>
				tone(ctx, out, { type: 'triangle', from: f, start: i * 0.08, length: 0.22 }),
			)
		case 'win':
			;[523, 659, 784, 1047].forEach((f, i) =>
				tone(ctx, out, { type: 'triangle', from: f, start: i * 0.12, length: 0.3 }),
			)
			return [523, 659, 784].forEach(f => tone(ctx, out, { from: f, start: 0.5, length: 0.9, peak: 0.5 }))
		case 'join':
			return tone(ctx, out, { from: 740, to: 1180, length: 0.12, peak: 0.6 })
		case 'turn':
			tone(ctx, out, { from: 880, length: 0.12, peak: 0.6 })
			return tone(ctx, out, { from: 1320, start: 0.13, length: 0.18, peak: 0.6 })
		case 'nope':
			return tone(ctx, out, { type: 'triangle', from: 300, to: 220, length: 0.2, peak: 0.5 })
	}
}
