'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from '@/components/layout/page-transition'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'
import { authErrorCode, authErrorMessage } from '@/features/auth/auth-errors'
import { resetSchema, type ResetValues } from '@/features/auth/auth-schemas'

export function ForgotPasswordForm() {
	const { sendPasswordReset } = useAuth()
	const [sentTo, setSentTo] = useState<string | null>(null)
	const [error, setError] = useState<string | null>(null)
	const form = useForm<ResetValues>({ resolver: zodResolver(resetSchema), defaultValues: { email: '' } })
	const { errors, isSubmitting } = form.formState

	const onSubmit = form.handleSubmit(async ({ email }) => {
		setError(null)
		try {
			await sendPasswordReset(email)
			setSentTo(email)
		} catch (err) {
			// Don't reveal whether an account exists for this address.
			if (authErrorCode(err) === 'auth/user-not-found') setSentTo(email)
			else setError(authErrorMessage(err))
		}
	})

	if (sentTo)
		return (
			<Alert>
				<MailCheck />
				<AlertTitle>Check your inbox</AlertTitle>
				<AlertDescription>
					If there’s an account for {sentTo}, a link to choose a new password is on its way. It can take a minute; check
					spam too.
					<Link href="/sign-in" className="mt-2 block font-medium text-foreground underline underline-offset-4">
						Back to sign in
					</Link>
				</AlertDescription>
			</Alert>
		)

	return (
		<form onSubmit={onSubmit} noValidate>
			<FieldGroup>
				{error && (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				)}
				<Field data-invalid={!!errors.email}>
					<FieldLabel htmlFor="email">Email</FieldLabel>
					<Input
						id="email"
						type="email"
						autoComplete="email"
						inputMode="email"
						aria-invalid={!!errors.email}
						{...form.register('email')}
					/>
					<FieldError errors={[errors.email]} />
				</Field>
				<Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
					{isSubmitting && <Spinner />} Email me a reset link
				</Button>
				<Link
					href="/sign-in"
					className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
				>
					Back to sign in
				</Link>
			</FieldGroup>
		</form>
	)
}
