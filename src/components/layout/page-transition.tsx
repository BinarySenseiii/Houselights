'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useTransition,
	type ComponentProps,
	type ReactNode,
} from 'react'

/**
 * Page transitions: a red marker scribbles across the screen, the next page renders underneath, and the
 * scribble lifts off from where it started. The router navigation runs inside a React transition, so the
 * scribble lifts exactly when the new page is ready. Links use Next.js's `onNavigate`, so new-tab clicks and
 * external links behave normally. With reduced motion, navigation is instant.
 */

type Phase = 'idle' | 'covering' | 'loading' | 'revealing'

export interface NavigateOptions {
	replace?: boolean
	scroll?: boolean
}

interface TransitionContextValue {
	navigate: (href: string, options?: NavigateOptions) => void
	phase: Phase
}

const TransitionContext = createContext<TransitionContextValue | null>(null)

// Overlapping marker strokes that cover a 100×100 box, stretched to the screen.
const COVER_PATH =
	'M-14 2C16 -6 50 8 114 -4C74 18 26 10 -12 20C30 28 72 20 114 16C82 38 30 32 -12 42C26 50 72 40 114 38C78 58 30 56 -12 64C30 72 72 62 114 60C76 80 26 76 -12 86C34 94 76 84 114 82C82 102 40 98 -14 108'

const EASE = [0.65, 0, 0.35, 1] as const

const isSameUrl = (href: string) => {
	try {
		const next = new URL(href, window.location.href)
		return next.pathname === window.location.pathname && next.search === window.location.search
	} catch {
		return true
	}
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
	const router = useRouter()
	const reduced = useReducedMotion()
	const [phase, setPhase] = useState<Phase>('idle')
	const [isPending, startTransition] = useTransition()
	const pending = useRef<{ href: string } & NavigateOptions>(null)
	const pushed = useRef(false)

	const go = useCallback(
		(href: string, options?: NavigateOptions) => {
			if (options?.replace) router.replace(href, { scroll: options.scroll })
			else router.push(href, { scroll: options?.scroll })
		},
		[router],
	)

	const navigate = useCallback<TransitionContextValue['navigate']>(
		(href, options) => {
			if (reduced || isSameUrl(href)) return go(href, options)
			if (phase !== 'idle') return
			pending.current = { href, ...options }
			setPhase('covering')
		},
		[reduced, go, phase],
	)

	const onCovered = () => {
		const next = pending.current
		pending.current = null
		if (!next) return setPhase('revealing')
		setPhase('loading')
		pushed.current = true
		startTransition(() => go(next.href, next))
	}

	// Lift the scribble once the transition has settled, or after a few seconds whatever happens.
	useEffect(() => {
		if (phase !== 'loading') return
		if (pushed.current && !isPending) {
			pushed.current = false
			const t = window.setTimeout(() => setPhase('revealing'), 80)
			return () => window.clearTimeout(t)
		}
		const timeout = window.setTimeout(() => setPhase('revealing'), 8000)
		return () => window.clearTimeout(timeout)
	}, [phase, isPending])

	const value = useMemo(() => ({ navigate, phase }), [navigate, phase])

	return (
		<TransitionContext value={value}>
			{children}
			<AnimatePresence>
				{phase !== 'idle' && (
					<motion.div
						key="scribble"
						className="fixed inset-0 z-[100] cursor-progress"
						aria-hidden
						exit={{ opacity: 0, transition: { duration: 0.1 } }}
					>
						<svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" fill="none">
							<motion.path
								d={COVER_PATH}
								stroke="var(--scribble)"
								strokeWidth={30}
								strokeLinecap="round"
								strokeLinejoin="round"
								initial={{ pathLength: 0, pathOffset: 0 }}
								animate={
									phase === 'revealing'
										? { pathLength: 0, pathOffset: 1, transition: { duration: 0.55, ease: EASE } }
										: { pathLength: 1, pathOffset: 0, transition: { duration: 0.5, ease: EASE } }
								}
								onAnimationComplete={() => {
									if (phase === 'covering') onCovered()
									else if (phase === 'revealing') setPhase('idle')
								}}
							/>
						</svg>
					</motion.div>
				)}
			</AnimatePresence>
		</TransitionContext>
	)
}

/** `navigate(href)` with the scribble, for code that changes page after an action (creating a night, signing in). */
export function usePageTransition() {
	const context = use(TransitionContext)
	if (!context) throw new Error('usePageTransition must be used inside <PageTransitionProvider>')
	return context
}

const hrefToString = (href: ComponentProps<typeof NextLink>['href']) =>
	typeof href === 'string'
		? href
		: `${href.pathname ?? ''}${typeof href.search === 'string' ? href.search : ''}${href.hash ?? ''}`

/** Next.js Link with the scribble transition for same-site page changes. */
export function Link({ onNavigate, href, replace, scroll, ...props }: ComponentProps<typeof NextLink>) {
	const transition = use(TransitionContext)
	const target = hrefToString(href)
	return (
		<NextLink
			href={href}
			replace={replace}
			scroll={scroll}
			onNavigate={event => {
				onNavigate?.(event)
				if (!transition || target.startsWith('#') || isSameUrl(target)) return
				event.preventDefault()
				transition.navigate(target, { replace, scroll: scroll ?? undefined })
			}}
			{...props}
		/>
	)
}
