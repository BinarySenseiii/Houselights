'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { GoogleButton } from '@/components/auth/google-button'
import { useNextPath } from '@/components/auth/redirect-when-signed-in'
import { Link, usePageTransition } from '@/components/layout/page-transition'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'
import { authErrorMessage } from '@/features/auth/auth-errors'
import { PASSWORD_MIN, signUpSchema, type SignUpValues } from '@/features/auth/auth-schemas'
import { UsernameTakenError } from '@/features/profile/profile-repository'

export function SignUpForm() {
	const { signUpWithEmail } = useAuth()
	const { navigate } = usePageTransition()
	const next = useNextPath()
	const [error, setError] = useState<string | null>(null)
	const form = useForm<SignUpValues>({
		resolver: zodResolver(signUpSchema),
		defaultValues: { name: '', username: '', email: '', password: '' },
	})
	const { errors, isSubmitting } = form.formState

	const onSubmit = form.handleSubmit(async values => {
		setError(null)
		try {
			const parsed = signUpSchema.parse(values)
			await signUpWithEmail(parsed)
			toast.success('Welcome to Houselights. We sent a link to confirm your email.')
			navigate(next, { replace: true })
		} catch (err) {
			if (err instanceof UsernameTakenError)
				form.setError('username', { message: 'That username is taken. Try another.' })
			else setError(authErrorMessage(err))
		}
	})

	return (
		<div className="space-y-6">
			<GoogleButton label="Sign up with Google" onSuccess={() => navigate(next, { replace: true })} />
			<FieldSeparator className="my-0">or with email</FieldSeparator>
			<form onSubmit={onSubmit} noValidate>
				<FieldGroup>
					{error && (
						<Alert variant="destructive">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					)}
					<Field data-invalid={!!errors.name}>
						<FieldLabel htmlFor="name">Your name</FieldLabel>
						<Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...form.register('name')} />
						<FieldError errors={[errors.name]} />
					</Field>
					<Field data-invalid={!!errors.username}>
						<FieldLabel htmlFor="username">Username</FieldLabel>
						<InputGroup>
							<InputGroupAddon>@</InputGroupAddon>
							<InputGroupInput
								id="username"
								autoComplete="username"
								autoCapitalize="none"
								spellCheck={false}
								aria-invalid={!!errors.username}
								{...form.register('username')}
							/>
						</InputGroup>
						<FieldDescription>Friends invite you by this. Lowercase letters, numbers and underscores.</FieldDescription>
						<FieldError errors={[errors.username]} />
					</Field>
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
						<FieldLabel htmlFor="password">Password</FieldLabel>
						<Input
							id="password"
							type="password"
							autoComplete="new-password"
							aria-invalid={!!errors.password}
							{...form.register('password')}
						/>
						<FieldDescription>At least {PASSWORD_MIN} characters, with a letter and a number.</FieldDescription>
						<FieldError errors={[errors.password]} />
					</Field>
					<Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
						{isSubmitting && <Spinner />} Create my account
					</Button>
				</FieldGroup>
			</form>
			<p className="text-center text-sm text-muted-foreground">
				Already have an account?{' '}
				<Link
					href={next === '/nights' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(next)}`}
					className="font-medium text-foreground underline underline-offset-4"
				>
					Sign in
				</Link>
			</p>
		</div>
	)
}
