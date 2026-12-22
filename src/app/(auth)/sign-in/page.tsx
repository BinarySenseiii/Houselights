import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthAside, AuthShell } from '@/components/auth/auth-shell'
import { RedirectWhenSignedIn } from '@/components/auth/redirect-when-signed-in'
import { SignInForm } from '@/components/auth/sign-in-form'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } }

export default function SignInPage() {
	return (
		<AuthShell
			title="Welcome back"
			lede="Sign in to get to your movie nights."
			aside={<AuthAside>Lights down. Friends in.</AuthAside>}
		>
			<Suspense>
				<RedirectWhenSignedIn />
				<SignInForm />
			</Suspense>
		</AuthShell>
	)
}
