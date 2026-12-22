'use client'

import { BadgeCheck, MailWarning } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePageTransition } from '@/components/layout/page-transition'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'
import { authErrorMessage } from '@/features/auth/auth-errors'

/** The email you sign in with, its verification, your password and signing out. */
export function AccountSettings() {
	const { user, usesPassword, resendVerification, sendPasswordReset, signOut } = useAuth()
	const { navigate } = usePageTransition()
	const [busy, setBusy] = useState<'verify' | 'reset' | 'out' | null>(null)
	if (!user) return null

	const run = async (what: 'verify' | 'reset' | 'out', task: () => Promise<void>, done?: string) => {
		setBusy(what)
		try {
			await task()
			if (done) toast.success(done)
		} catch (err) {
			toast.error(authErrorMessage(err))
		} finally {
			setBusy(null)
		}
	}

	const providers = user.providerData.map(p => p.providerId)

	return (
		<div className="space-y-6">
			<div>
				<p className="text-sm text-muted-foreground">Email</p>
				<p className="mt-1 flex flex-wrap items-center gap-2 font-medium break-all">
					{user.email}
					{user.emailVerified ? (
						<Badge variant="secondary">
							<BadgeCheck /> Verified
						</Badge>
					) : (
						<Badge variant="outline" className="border-bulb/50 text-bulb">
							<MailWarning /> Not verified
						</Badge>
					)}
				</p>
				<p className="mt-1 text-sm text-muted-foreground">
					You sign in with{' '}
					{[providers.includes('google.com') && 'Google', providers.includes('password') && 'your email and password']
						.filter(Boolean)
						.join(' or ')}
					.
				</p>
				{!user.emailVerified && (
					<Button
						variant="outline"
						size="sm"
						className="mt-3"
						disabled={!!busy}
						onClick={() => run('verify', resendVerification, `Verification email sent to ${user.email}`)}
					>
						{busy === 'verify' && <Spinner />} Send the verification email again
					</Button>
				)}
			</div>
			{usesPassword && user.email && (
				<div>
					<p className="text-sm text-muted-foreground">Password</p>
					<p className="mt-1 text-sm">We’ll email you a link to choose a new one.</p>
					<Button
						variant="outline"
						size="sm"
						className="mt-3"
						disabled={!!busy}
						onClick={() =>
							run('reset', () => sendPasswordReset(user.email!), `Password reset link sent to ${user.email}`)
						}
					>
						{busy === 'reset' && <Spinner />} Email me a reset link
					</Button>
				</div>
			)}
			<div>
				<Button
					variant="ghost"
					className="-ml-3 text-destructive hover:text-destructive"
					disabled={!!busy}
					onClick={() =>
						run('out', async () => {
							await signOut()
							navigate('/', { replace: true })
						})
					}
				>
					{busy === 'out' && <Spinner />} Sign out
				</Button>
			</div>
		</div>
	)
}
