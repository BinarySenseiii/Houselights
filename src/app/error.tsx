'use client'

import { RotateCcw } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'

/** Something broke while rendering a page. Offers a retry, which re-renders the segment. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
	useEffect(() => console.error(error), [error])
	return (
		<main id="main" className="grid min-h-[70dvh] place-items-center px-6 py-16">
			<div className="max-w-md text-center">
				<h1 className="text-5xl">The projector jammed</h1>
				<p className="mt-3 text-muted-foreground">
					Something went wrong showing this page. Try again, and if it keeps happening, come back in a few minutes.
				</p>
				{error.digest && <p className="mt-2 text-xs text-muted-foreground">Reference: {error.digest}</p>}
				<div className="mt-8 flex flex-wrap justify-center gap-3">
					<Button onClick={reset}>
						<RotateCcw /> Try again
					</Button>
					<Button asChild variant="outline">
						<Link href="/">Back to the lobby</Link>
					</Button>
				</div>
			</div>
		</main>
	)
}
