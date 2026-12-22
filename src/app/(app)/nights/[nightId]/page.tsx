import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NightView } from '@/components/movie-night/night-view'

// Signed-in pages render once Firebase Auth has resolved in the browser (see AuthGate), so there is no
// server-rendered UI to validate for instant navigation.
export const instant = false

export const metadata: Metadata = { title: 'Movie night', robots: { index: false } }

export default function NightPage({ params }: { params: Promise<{ nightId: string }> }) {
	return (
		<Suspense>
			<NightView params={params} />
		</Suspense>
	)
}
