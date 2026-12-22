import { cn } from '@/lib/utils'

/**
 * The Houselights mark: a dimmable bulb drawn as a red marker loop, beside a condensed lowercase wordmark.
 * Pure SVG and text, so it inherits the theme and stays crisp at any size.
 */
export function LogoMark({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 32 32" aria-hidden className={cn('size-7 shrink-0', className)} fill="none">
			<path
				d="M16 3.5c-6 0-10.2 4.4-10.2 10 0 3.6 1.9 6.2 4 8.1 1.2 1.1 1.7 2.3 1.7 3.6h9c0-1.3.6-2.6 1.8-3.7 2.1-1.9 3.9-4.5 3.9-8 0-5.6-4.3-10-10.2-10Z"
				stroke="var(--scribble)"
				strokeWidth="2.4"
				strokeLinejoin="round"
			/>
			<path d="M12.4 28.4h7.2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
			<path
				d="M12.6 12.8c1.3-2.4 3-3.3 5.2-2.9"
				stroke="var(--scribble)"
				strokeWidth="2"
				strokeLinecap="round"
				opacity=".55"
			/>
		</svg>
	)
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
	return (
		<span className={cn('inline-flex items-center gap-1.5 text-foreground', className)}>
			<LogoMark />
			{!compact && (
				<span className="font-display text-[1.55rem] leading-none font-extrabold tracking-tight lowercase">
					house<span className="text-primary">lights</span>
				</span>
			)}
			<span className="sr-only">Houselights</span>
		</span>
	)
}
