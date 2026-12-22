import type { Metadata } from 'next'
import { AuthAside, AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } }

export default function ForgotPasswordPage() {
	return (
		<AuthShell
			title="Forgot your password?"
			lede="Enter the email you signed up with and we’ll send you a link to choose a new one."
			aside={<AuthAside>It happens. Even mid-credits.</AuthAside>}
		>
			<ForgotPasswordForm />
		</AuthShell>
	)
}
