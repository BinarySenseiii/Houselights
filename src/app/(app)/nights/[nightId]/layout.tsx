import { Suspense, type ReactNode } from 'react'
import { NightSession } from '@/components/movie-night/night-session'

export default function NightLayout({
	children,
	params,
}: {
	children: ReactNode
	params: Promise<{ nightId: string }>
}) {
	return (
		<>
			{children}
			<Suspense>
				<NightSession params={params} />
			</Suspense>
		</>
	)
}
