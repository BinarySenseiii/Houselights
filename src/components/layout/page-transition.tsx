'use client'

import { motion, useReducedMotion } from 'motion/react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import {
	createContext,
	use,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	useTransition,
	type ComponentProps,
	type ReactNode,
} from 'react'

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

const COVER_PATH =
	'M-24 2C16 -6 50 8 114 -4C74 18 26 10 -12 20C30 28 72 20 114 16C82 38 30 32 -12 42C26 50 72 40 114 38C78 58 30 56 -12 64C30 72 72 62 114 60C76 80 26 76 -12 86C34 94 76 84 114 82C82 102 40 98 -24 110'

const ERASE_PATH =
	'M-24 -6C18 4 60 -10 116 8C80 24 28 14 -14 30C28 38 70 26 116 34C84 52 30 44 -14 54C24 62 74 50 116 58C80 76 30 68 -14 78C28 86 70 76 116 82C86 98 40 92 -24 106'

const STROKE = { strokeWidth: 30, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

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

	useEffect(() => {
		if (phase !== 'loading') return
		if (!pushed.current || isPending) {
			const timeout = window.setTimeout(() => setPhase('revealing'), 8000)
			return () => window.clearTimeout(timeout)
		}
		let frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				pushed.current = false
				setPhase('revealing')
			})
		})
		return () => cancelAnimationFrame(frame)
	}, [phase, isPending])

	const value = useMemo(() => ({ navigate, phase }), [navigate, phase])

	return (
		<TransitionContext value={value}>
			{children}
			{phase !== 'idle' && (
				<ScribbleOverlay
					revealing={phase === 'revealing'}
					onCovered={() => {
						if (phase === 'covering') onCovered()
					}}
					onErased={() => setPhase('idle')}
				/>
			)}
		</TransitionContext>
	)
}

function ScribbleOverlay({
	revealing,
	onCovered,
	onErased,
}: {
	revealing: boolean
	onCovered: () => void
	onErased: () => void
}) {
	const maskId = `scribble-erase-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
	return (
		<div className="fixed inset-0 z-100 cursor-progress contain-strict" aria-hidden>
			<svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" fill="none">
				<defs>
					<mask id={maskId} maskUnits="userSpaceOnUse" x="-50" y="-50" width="200" height="200">
						<rect x="-50" y="-50" width="200" height="200" fill="#fff" />
						<motion.path
							d={ERASE_PATH}
							stroke="#000"
							{...STROKE}
							initial={{ pathLength: 0 }}
							animate={{ pathLength: revealing ? 1 : 0 }}
							transition={{ duration: revealing ? 0.6 : 0, ease: EASE }}
							onAnimationComplete={() => {
								if (revealing) onErased()
							}}
						/>
					</mask>
				</defs>
				<g mask={`url(#${maskId})`}>
					<motion.path
						d={COVER_PATH}
						stroke="var(--scribble)"
						{...STROKE}
						initial={{ pathLength: 0 }}
						animate={{ pathLength: 1 }}
						transition={{ duration: 0.55, ease: EASE }}
						onAnimationComplete={onCovered}
					/>
				</g>
			</svg>
		</div>
	)
}

export function usePageTransition() {
	const context = use(TransitionContext)
	if (!context) throw new Error('usePageTransition must be used inside <PageTransitionProvider>')
	return context
}

const hrefToString = (href: ComponentProps<typeof NextLink>['href']) =>
	typeof href === 'string'
		? href
		: `${href.pathname ?? ''}${typeof href.search === 'string' ? href.search : ''}${href.hash ?? ''}`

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
