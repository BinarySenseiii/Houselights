'use client'

import { useEffect, useRef, useState } from 'react'
import { type LudoRoll } from '@/features/ludo/engine'
import { cn } from '@/lib/utils'

export const ROLL_MS = 750

const PIPS: Record<number, number[]> = {
	1: [4],
	2: [0, 8],
	3: [0, 4, 8],
	4: [0, 2, 6, 8],
	5: [0, 2, 4, 6, 8],
	6: [0, 2, 3, 5, 6, 8],
}

const FACES: { value: number; transform: string }[] = [
	{ value: 1, transform: 'rotateY(0deg)' },
	{ value: 2, transform: 'rotateY(90deg)' },
	{ value: 3, transform: 'rotateX(90deg)' },
	{ value: 4, transform: 'rotateX(-90deg)' },
	{ value: 5, transform: 'rotateY(-90deg)' },
	{ value: 6, transform: 'rotateY(180deg)' },
]

const SHOW: Record<number, string> = {
	1: 'rotateX(-10deg) rotateY(12deg)',
	2: 'rotateX(-10deg) rotateY(-78deg)',
	3: 'rotateX(-10deg) rotateY(12deg) rotateX(-90deg)',
	4: 'rotateX(-10deg) rotateY(12deg) rotateX(90deg)',
	5: 'rotateX(-10deg) rotateY(102deg)',
	6: 'rotateX(-10deg) rotateY(192deg)',
}

export function useRollAnimation(roll: LudoRoll | null, onStart: () => void) {
	const [doneSeq, setDoneSeq] = useState(() => roll?.seq ?? 0)
	const onStartRef = useRef(onStart)
	useEffect(() => {
		onStartRef.current = onStart
	})
	const rollingSeq = roll && roll.seq > doneSeq ? roll.seq : null
	useEffect(() => {
		if (rollingSeq === null) return
		onStartRef.current()
		const timer = setTimeout(() => setDoneSeq(rollingSeq), ROLL_MS)
		return () => clearTimeout(timer)
	}, [rollingSeq])
	return rollingSeq !== null
}

export function LudoDice({
	value,
	rolling,
	canRoll,
	onRoll,
	size = 56,
	tint,
}: {
	value: number | null
	rolling: boolean
	canRoll: boolean
	onRoll: () => void
	size?: number
	tint?: string
}) {
	const half = size / 2
	const face = value ?? 1
	return (
		<button
			type="button"
			onClick={onRoll}
			disabled={!canRoll}
			aria-label={canRoll ? 'Roll the dice' : value ? `Dice shows ${value}` : 'Dice'}
			className={cn(
				'group relative shrink-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-bulb focus-visible:ring-offset-2 focus-visible:ring-offset-background',
				canRoll && 'cursor-pointer',
			)}
			style={{ width: size, height: size, perspective: size * 6 }}
		>
			{canRoll && (
				<span
					aria-hidden
					className={cn(
						'absolute animate-pulse rounded-2xl motion-reduce:animate-none',
						size < 44 ? '-inset-1' : '-inset-2',
					)}
					style={{ boxShadow: `0 0 0 2px ${tint ?? 'var(--bulb)'}, 0 0 24px 4px ${tint ?? 'var(--bulb)'}` }}
				/>
			)}
			<span
				aria-hidden
				className={cn(
					'absolute inset-0 transition-transform duration-500 ease-out [transform-style:preserve-3d] motion-reduce:transition-none',
					rolling && 'animate-[ludo-tumble_0.75s_ease-out] motion-reduce:animate-none',
					canRoll && 'group-hover:scale-105',
				)}
				style={{ transform: rolling ? undefined : SHOW[face] }}
			>
				{FACES.map(f => (
					<span
						key={f.value}
						className="absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-[22%] border border-black/10 bg-gradient-to-br from-white to-[#ece6dc] p-[14%] shadow-[inset_0_-3px_6px_rgba(0,0,0,0.12)]"
						style={{ transform: `${f.transform} translateZ(${half}px)`, backfaceVisibility: 'hidden' }}
					>
						{Array.from({ length: 9 }, (_, i) => (
							<span key={i} className="grid place-items-center">
								{PIPS[f.value].includes(i) && (
									<span
										className="block aspect-square w-[70%] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]"
										style={{ background: f.value === 1 ? '#e5484d' : '#2a2320' }}
									/>
								)}
							</span>
						))}
					</span>
				))}
			</span>
		</button>
	)
}
