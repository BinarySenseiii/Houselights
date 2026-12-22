'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { GoogleButton } from '@/components/auth/google-button'
import { useNextPath } from '@/components/auth/redirect-when-signed-in'
import { Link, usePageTransition } from '@/components/layout/page-transition'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'
import { authErrorMessage } from '@/features/auth/auth-errors'
import { signInSchema, type SignInValues } from '@/features/auth/auth-schemas'

export function SignInForm() {
	const { signInWithEmail } = useAuth()
	const { navigate } = usePageTransition()
	const next = useNextPath()
	const [error, setError] = useState<string | null>(null)
	const form = useForm<SignInValues>({
		resolver: zodResolver(signInSchema),
		defaultValues: { email: '', password: '' },
	})
	const { errors, isSubmitting } = form.formState

	const onSubmit = form.handleSubmit(async values => {
		setError(null)
		try {
			await signInWithEmail(values.email, values.password)
			navigate(next, { replace: true })
		} catch (err) {
			setError(authErrorMessage(err))
		}
	})

	return (
		<div className="space-y-6">
			<GoogleButton onSuccess={() => navigate(next, { replace: true })} />
			<FieldSeparator className="my-0">or with email</FieldSeparator>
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
					<Field data-invalid={!!errors.password}>
						<div className="flex items-center justify-between">
							<FieldLabel htmlFor="password">Password</FieldLabel>
							<Link
								href="/forgot-password"
								className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
							>
								Forgot it?
							</Link>
						</div>
						<Input
							id="password"
							type="password"
							autoComplete="current-password"
							aria-invalid={!!errors.password}
							{...form.register('password')}
						/>
						<FieldError errors={[errors.password]} />
					</Field>
					<Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
						{isSubmitting && <Spinner />} Sign in
					</Button>
				</FieldGroup>
			</form>
			<p className="text-center text-sm text-muted-foreground">
				New here?{' '}
				<Link
					href={next === '/nights' ? '/sign-up' : `/sign-up?next=${encodeURIComponent(next)}`}
					className="font-medium text-foreground underline underline-offset-4"
				>
					Create an account
				</Link>
			</p>
		</div>
	)
}
