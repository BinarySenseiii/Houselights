import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthAside, AuthShell } from '@/components/auth/auth-shell'
import { RedirectWhenSignedIn } from '@/components/auth/redirect-when-signed-in'
import { SignUpForm } from '@/components/auth/sign-up-form'

export const metadata: Metadata = {
	title: 'Create an account',
	description: 'Create a free Houselights account to host movie nights with friends.',
}

export default function SignUpPage() {
	return (
		<AuthShell
			title="Save your seat"
			lede="A free account to host movie nights, or join the ones you’re invited to."
			aside={<AuthAside>Your living room. Their living rooms. One film.</AuthAside>}
		>
			<Suspense>
				<RedirectWhenSignedIn />
				<SignUpForm />
			</Suspense>
		</AuthShell>
	)
}
