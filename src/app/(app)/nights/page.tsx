import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NightsDashboard } from '@/components/movie-night/nights-dashboard'

export const instant = false

export const metadata: Metadata = { title: 'Your movie nights', robots: { index: false } }

export default function NightsPage() {
	return (
		<Suspense>
			<NightsDashboard />
		</Suspense>
	)
}
