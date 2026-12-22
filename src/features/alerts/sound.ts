/**
 * Notification chimes, made with the Web Audio API: no sound files to download and nothing to license.
 * Browsers only allow audio after the person has interacted with the page, so the audio context starts
 * suspended and is resumed on the first click or key press (see unlockAudioOnInteraction).
 */

export type Chime = 'notify' | 'chat' | 'afk'

// [frequency in Hz, start offset in seconds]: soft sine notes, a gentle rising interval.
const NOTES: Record<Chime, [number, number][]> = {
	notify: [
		[880, 0],
		[1318.5, 0.12],
	],
	chat: [[1046.5, 0]],
	afk: [
		[659.3, 0],
		[880, 0.13],
		[1046.5, 0.26],
	],
}
const VOLUME = 0.16
// A burst of messages makes one chime, not a rattle.
const MIN_GAP_MS = 1500

type AudioContextClass = typeof AudioContext
let context: AudioContext | null = null
let lastPlayed = 0

const getContext = () => {
	if (typeof window === 'undefined') return null
	const Ctor: AudioContextClass | undefined =
		window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext
	if (!Ctor) return null
	context ??= new Ctor()
	return context
}

export const audioSupported = () => getContext() !== null

/** Call from a click or key press: browsers only start audio inside one. */
export const unlockAudio = async () => {
	const ctx = getContext()
	if (ctx && ctx.state === 'suspended') await ctx.resume().catch(() => undefined)
	return ctx?.state === 'running'
}

/** Resumes audio on the first interaction anywhere on the page. Returns a cleanup function. */
export const unlockAudioOnInteraction = () => {
	if (typeof window === 'undefined') return () => undefined
	const events = ['pointerdown', 'keydown', 'touchstart'] as const
	const handler = () => {
		unlockAudio().then(running => {
			if (running) events.forEach(e => window.removeEventListener(e, handler))
		})
	}
	events.forEach(e => window.addEventListener(e, handler, { passive: true }))
	return () => events.forEach(e => window.removeEventListener(e, handler))
}

/** Plays a chime if audio is allowed. Returns false when the browser hasn't allowed sound yet. */
export const playChime = (kind: Chime, { force = false } = {}) => {
	const ctx = getContext()
	if (!ctx || ctx.state !== 'running') return false
	const nowMs = Date.now()
	if (!force && nowMs - lastPlayed < MIN_GAP_MS) return true
	lastPlayed = nowMs

	const start = ctx.currentTime + 0.02
	const master = ctx.createGain()
	master.gain.value = VOLUME
	master.connect(ctx.destination)
	for (const [frequency, offset] of NOTES[kind]) {
		const osc = ctx.createOscillator()
		const env = ctx.createGain()
		osc.type = 'sine'
		osc.frequency.value = frequency
		env.gain.setValueAtTime(0.0001, start + offset)
		env.gain.exponentialRampToValueAtTime(1, start + offset + 0.02)
		env.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.5)
		osc.connect(env)
		env.connect(master)
		osc.start(start + offset)
		osc.stop(start + offset + 0.55)
	}
	return true
}
