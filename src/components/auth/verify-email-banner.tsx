'use client'

import { MailWarning, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-provider'
import { authErrorMessage } from '@/features/auth/auth-errors'

/** A reminder for email sign-ups who haven't clicked the link yet. Google accounts are already verified. */
export function VerifyEmailBanner() {
	const { user, usesPassword, resendVerification, refreshUser } = useAuth()
	const [hidden, setHidden] = useState(false)
	const [sending, setSending] = useState(false)
	if (!user || !usesPassword || user.emailVerified || hidden) return null
	return (
		<div className="border-b bg-bulb/10" role="status">
			<div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
				<MailWarning className="size-4 shrink-0 text-bulb" aria-hidden />
				<p className="min-w-0 flex-1">
					Check <b className="break-all">{user.email}</b> for a link to verify your email.
				</p>
				<div className="flex items-center gap-1">
					<Button
						size="sm"
						variant="ghost"
						disabled={sending}
						onClick={async () => {
							setSending(true)
							try {
								await resendVerification()
								toast.success('Sent. It can take a minute to arrive.')
							} catch (err) {
								toast.error(authErrorMessage(err))
							} finally {
								setSending(false)
							}
						}}
					>
						Send again
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={async () => {
							await refreshUser()
							toast.message('Checked your account', {
								description: 'If you’ve clicked the link, this note disappears.',
							})
						}}
					>
						I’ve verified
					</Button>
					<Button size="icon-sm" variant="ghost" onClick={() => setHidden(true)} aria-label="Hide for now">
						<X />
					</Button>
				</div>
			</div>
		</div>
	)
}
