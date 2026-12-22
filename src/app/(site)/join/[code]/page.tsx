import type { Metadata } from 'next'
import { Suspense } from 'react'
import { JoinNight } from '@/components/movie-night/join-night'
import { Spinner } from '@/components/ui/spinner'
import { fetchInvite } from '@/server/invites'

type Params = Promise<{ code: string }>

/** The link preview (WhatsApp, iMessage…) shows the night's name and host. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
	const invite = await fetchInvite((await params).code)
	if (!invite) return { title: 'Movie night invite', robots: { index: false } }
	const title = `Join “${invite.title}”`
	const description = `${invite.hostName} invited you to a movie night on Houselights.`
	return {
		title,
		description,
		robots: { index: false },
		openGraph: { title, description },
		twitter: { title, description },
	}
}

export default function JoinPage({ params }: { params: Params }) {
	return (
		<Suspense
			fallback={
				<div className="grid min-h-[60vh] place-items-center">
					<Spinner className="size-6 text-primary" />
				</div>
			}
		>
			<JoinLoader params={params} />
		</Suspense>
	)
}

async function JoinLoader({ params }: { params: Params }) {
	const { code } = await params
	return <JoinNight code={code} initial={await fetchInvite(code)} />
}
