import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NightView } from '@/components/movie-night/night-view'

export const instant = false

export const metadata: Metadata = { title: 'Movie night', robots: { index: false } }

export default function NightPage({ params }: { params: Promise<{ nightId: string }> }) {
	return (
		<Suspense>
			<NightView params={params} />
		</Suspense>
	)
}
