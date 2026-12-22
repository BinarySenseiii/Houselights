import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LudoPage } from '@/components/movie-night/ludo/ludo-entry'

export const instant = false

export const metadata: Metadata = { title: 'Ludo', robots: { index: false } }

export default function NightLudoPage({ params }: { params: Promise<{ nightId: string }> }) {
	return (
		<Suspense>
			<LudoPage params={params} />
		</Suspense>
	)
}
