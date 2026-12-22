import { type ReactNode } from 'react'
import { Circled } from '@/components/brand/scribble'
import { Logo } from '@/components/brand/logo'
import { Link } from '@/components/layout/page-transition'

/**
 * The sign-in and sign-up frame: the form on one side, and on wide screens a velvet "lights down" panel on
 * the other. Quiet on purpose; the form is the job.
 */
export function AuthShell({
	title,
	lede,
	children,
	aside,
}: {
	title: string
	lede: ReactNode
	children: ReactNode
	aside: ReactNode
}) {
	return (
		<div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
			<div className="flex flex-col px-5 py-6 sm:px-10">
				<Link href="/" className="self-start rounded-md" aria-label="Houselights home">
					<Logo />
				</Link>
				<main id="main" className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
					<h1 className="text-5xl leading-none">{title}</h1>
					<p className="mt-3 text-muted-foreground">{lede}</p>
					<div className="mt-8">{children}</div>
				</main>
			</div>
			<aside className="grain relative hidden overflow-hidden bg-velvet text-[#f5eee8] lg:flex lg:flex-col lg:justify-end lg:p-14">
				<div
					aria-hidden
					className="absolute inset-0 bg-[radial-gradient(120%_80%_at_80%_0%,rgba(234,42,49,0.28),transparent_60%),radial-gradient(90%_60%_at_0%_100%,rgba(242,181,68,0.12),transparent_60%)]"
				/>
				<div className="relative max-w-lg">{aside}</div>
			</aside>
		</div>
	)
}

export function AuthAside({ children }: { children: ReactNode }) {
	return (
		<>
			<p className="font-display text-7xl leading-[0.9] font-extrabold tracking-tight xl:text-8xl">{children}</p>
			<p className="mt-6 text-lg text-[#f5eee8]/75">
				Friday, 8 PM. Your sofa, their sofas, one film, <Circled>perfectly</Circled> in sync.
			</p>
		</>
	)
}
