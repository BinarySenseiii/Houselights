import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NightsDashboard } from '@/components/movie-night/nights-dashboard'

// Signed-in pages render once Firebase Auth has resolved in the browser (see AuthGate), so there is no
// server-rendered UI to validate for instant navigation.
export const instant = false

export const metadata: Metadata = { title: 'Your movie nights', robots: { index: false } }

export default function NightsPage() {
	return (
		<Suspense>
			<NightsDashboard />
		</Suspense>
	)
}
