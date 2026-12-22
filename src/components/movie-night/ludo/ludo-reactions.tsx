'use client'

import { useState } from 'react'
import { REACTIONS, type Reaction, type ReactionEmoji } from '@/features/ludo/use-reactions'
import { cn } from '@/lib/utils'

const lane = (id: string) => {
	let h = 0
	for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997
	return 12 + (h % 76)
}

export function FloatingReactions({
	reactions,
	names,
}: {
	reactions: Reaction[]
	names: (uid: string, fallback: string) => string
}) {
	const [gone, setGone] = useState<Set<string>>(() => new Set())
	return (
		<div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-48 overflow-hidden">
			{reactions
				.filter(r => !gone.has(r.id))
				.map(r => (
					<span
						key={r.id}
						className="absolute bottom-2 flex animate-[ludo-float_2.6s_ease-out_forwards] flex-col items-center motion-reduce:animate-none"
						style={{ left: `${lane(r.id)}%` }}
						onAnimationEnd={() => setGone(prev => new Set(prev).add(r.id))}
					>
						<span className="text-4xl drop-shadow-lg">{r.emoji}</span>
						<span className="rounded-full bg-black/60 px-1.5 text-[10px] text-white">{names(r.uid, r.name)}</span>
					</span>
				))}
		</div>
	)
}

export function ReactionBar({ onReact, className }: { onReact: (emoji: ReactionEmoji) => void; className?: string }) {
	return (
		<div role="group" aria-label="Send a reaction" className={cn('flex flex-wrap gap-1', className)}>
			{REACTIONS.map(emoji => (
				<button
					key={emoji}
					type="button"
					onClick={() => onReact(emoji)}
					className="grid size-10 place-items-center rounded-full bg-white/[0.06] text-xl transition-transform hover:scale-110 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-bulb focus-visible:outline-none active:scale-95"
					aria-label={`React with ${emoji}`}
				>
					{emoji}
				</button>
			))}
		</div>
	)
}
