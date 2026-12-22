'use client'

import { useEffect } from 'react'
import './globals.css'
import { displayFont, textFont } from './fonts'

/** The last line of defence: the root layout itself failed, so this renders its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
	useEffect(() => console.error(error), [error])
	return (
		<html lang="en" className={`dark ${displayFont.variable} ${textFont.variable}`}>
			<body className="grid min-h-dvh place-items-center bg-background px-6 font-sans text-foreground antialiased">
				<main className="max-w-md text-center">
					<h1 className="text-5xl">Houselights hit a snag</h1>
					<p className="mt-3 text-muted-foreground">The page couldn’t load. Try again in a moment.</p>
					<button
						type="button"
						onClick={reset}
						className="mt-8 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
					>
						Try again
					</button>
				</main>
			</body>
		</html>
	)
}
