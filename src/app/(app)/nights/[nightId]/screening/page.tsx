import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ScreeningRoom } from '@/components/movie-night/screening/screening-room'

// Signed-in pages render once Firebase Auth has resolved in the browser (see AuthGate), so there is no
// server-rendered UI to validate for instant navigation.
export const instant = false

export const metadata: Metadata = { title: 'Screening room', robots: { index: false } }

export default function ScreeningPage({ params }: { params: Promise<{ nightId: string }> }) {
	return (
		<Suspense>
			<ScreeningRoom params={params} />
		</Suspense>
	)
}
