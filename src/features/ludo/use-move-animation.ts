import { useEffect, useRef, useState } from 'react'
import { BASE, FINISH, stepsBetween } from './board'
import { type LudoMatch, type LudoMove } from './engine'

export const STEP_MS = 160
const SETTLE_MS = 520

export interface MoveAnimation {
	seq: number
	uid: string
	piece: number
	progress: number
	sentHome: boolean
	burst: 'capture' | 'home' | null
}

export const pieceKey = (uid: string, piece: number) => `${uid}:${piece}`

const startOf = (move: LudoMove): MoveAnimation => ({
	seq: move.seq,
	uid: move.uid,
	piece: move.piece,
	progress: move.from,
	sentHome: false,
	burst: null,
})

export function useMoveAnimation(match: LudoMatch | null, onEvent: (kind: 'step' | 'capture' | 'home') => void) {
	const move = match?.lastMove ?? null
	const [doneSeq, setDoneSeq] = useState(() => move?.seq ?? 0)
	const [anim, setAnim] = useState<MoveAnimation | null>(null)
	const onEventRef = useRef(onEvent)
	useEffect(() => {
		onEventRef.current = onEvent
	})

	const pending = move && move.seq > doneSeq ? move : null
	const pendingSeq = pending?.seq ?? null
	const pendingRef = useRef(pending)
	useEffect(() => {
		pendingRef.current = pending
	})

	useEffect(() => {
		const pending = pendingRef.current
		if (pendingSeq === null || !pending) return
		const timers: ReturnType<typeof setTimeout>[] = []
		const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms))
		const steps = stepsBetween(pending.from, pending.to)
		steps.forEach((progress, i) =>
			at(i * STEP_MS, () => {
				setAnim({ ...startOf(pending), progress })
				onEventRef.current('step')
			}),
		)
		const landed = steps.length * STEP_MS
		const burst = pending.captured.length ? 'capture' : pending.to === FINISH ? 'home' : null
		at(landed, () => {
			setAnim({ ...startOf(pending), progress: pending.to, sentHome: true, burst })
			if (burst) onEventRef.current(burst)
		})
		at(landed + SETTLE_MS, () => {
			setAnim(null)
			setDoneSeq(pending.seq)
		})
		return () => timers.forEach(clearTimeout)
	}, [pendingSeq])

	const active = pending ? (anim?.seq === pending.seq ? anim : startOf(pending)) : null

	const shown = (uid: string, piece: number) => {
		const actual = match?.pieces[uid]?.[piece] ?? BASE
		if (!active || !pending) return actual
		if (active.uid === uid && active.piece === piece) return active.progress
		const caught = pending.captured.find(c => c.uid === uid && c.piece === piece)
		if (caught && !active.sentHome) return caught.from
		return actual
	}

	return { shown, active, animating: !!pending }
}
