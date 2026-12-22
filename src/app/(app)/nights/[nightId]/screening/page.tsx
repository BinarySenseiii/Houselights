import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ScreeningRoom } from '@/components/movie-night/screening/screening-room'

export const instant = false

export const metadata: Metadata = { title: 'Screening room', robots: { index: false } }

export default function ScreeningPage({ params }: { params: Promise<{ nightId: string }> }) {
	return (
		<Suspense>
			<ScreeningRoom params={params} />
		</Suspense>
	)
}
