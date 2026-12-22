'use client'

import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Hand-drawn red marker marks: the Houselights signature. Each path is fixed (not random) so server and
 * browser draw the same line, and each draws itself in once when it scrolls into view.
 */

const CIRCLE = 'M52 6C30 4 8 13 5 30c-3 17 17 28 43 29 27 1 46-8 47-23C96 19 77 6 50 7 34 8 19 13 14 20'
const UNDERLINE = 'M3 9c18-4 38-6 58-5 12 1 24 2 36 0M14 13c20-3 44-3 70-1'
const STAR = 'M50 4l9 30 31 2-25 18 9 31-24-19-26 19 10-31-25-18 31-2z'

const SHAPES = {
	circle: { d: CIRCLE, viewBox: '0 0 100 64' },
	underline: { d: UNDERLINE, viewBox: '0 0 100 16' },
	star: { d: STAR, viewBox: '0 0 100 100' },
}

export type ScribbleShape = keyof typeof SHAPES

export function ScribbleMark({
	shape,
	className,
	strokeWidth = 3,
	delay = 0.2,
	duration = 0.9,
}: {
	shape: ScribbleShape
	className?: string
	strokeWidth?: number
	delay?: number
	duration?: number
}) {
	const reduced = useReducedMotion()
	const { d, viewBox } = SHAPES[shape]
	return (
		<svg
			viewBox={viewBox}
			preserveAspectRatio="none"
			aria-hidden
			className={cn('pointer-events-none overflow-visible', className)}
			fill="none"
		>
			<motion.path
				d={d}
				stroke="var(--scribble)"
				strokeWidth={strokeWidth}
				strokeLinecap="round"
				strokeLinejoin="round"
				vectorEffect="non-scaling-stroke"
				initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
				whileInView={{ pathLength: 1 }}
				viewport={{ once: true, amount: 0.6 }}
				transition={{ duration: reduced ? 0 : duration, delay: reduced ? 0 : delay, ease: [0.65, 0, 0.35, 1] }}
			/>
		</svg>
	)
}

/** Circles a word or phrase in red marker, like a note on a cinema programme. */
export function Circled({ children, className, delay }: { children: ReactNode; className?: string; delay?: number }) {
	return (
		<span className={cn('relative inline-block whitespace-nowrap', className)}>
			{children}
			<ScribbleMark
				shape="circle"
				delay={delay}
				strokeWidth={3.5}
				className="absolute -inset-x-[12%] -inset-y-[22%] h-[144%] w-[124%]"
			/>
		</span>
	)
}

/** Underlines a phrase with a quick double stroke. */
export function Underlined({
	children,
	className,
	delay,
}: {
	children: ReactNode
	className?: string
	delay?: number
}) {
	return (
		<span className={cn('relative inline-block', className)}>
			{children}
			<ScribbleMark
				shape="underline"
				delay={delay}
				strokeWidth={3}
				className="absolute -bottom-[0.28em] left-0 h-[0.4em] w-full"
			/>
		</span>
	)
}
