import type { Metadata } from 'next'
import { Link } from '@/components/layout/page-transition'
import { Circled } from '@/components/brand/scribble'
import { Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
	return (
		<main id="main" className="grain relative grid min-h-dvh place-items-center bg-background px-6 py-16">
			<div className="max-w-xl text-center">
				<Link href="/" className="inline-block">
					<Logo />
				</Link>
				<p className="mt-12 font-display text-[9rem] leading-none font-extrabold sm:text-[12rem]">
					<Circled>404</Circled>
				</p>
				<h1 className="mt-6 text-4xl">This reel is missing</h1>
				<p className="mt-3 text-muted-foreground">The page may have moved, or the link has a typo in it.</p>
				<div className="mt-8 flex flex-wrap justify-center gap-3">
					<Button asChild size="lg">
						<Link href="/">Back to the lobby</Link>
					</Button>
					<Button asChild size="lg" variant="outline">
						<Link href="/discover">Browse films</Link>
					</Button>
				</div>
			</div>
		</main>
	)
}
