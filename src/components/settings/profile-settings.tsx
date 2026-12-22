'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAuth } from '@/features/auth/auth-provider'
import { profileSchema, type ProfileValues } from '@/features/auth/auth-schemas'
import { claimUsername, saveDisplayName, UsernameTakenError } from '@/features/profile/profile-repository'

/** Your name and username: what other people see in nights, guest lists and chat. */
export function ProfileSettings() {
	const { user, profile } = useAuth()
	const form = useForm<ProfileValues>({
		resolver: zodResolver(profileSchema),
		defaultValues: { name: profile?.displayName ?? '', username: profile?.username ?? '' },
	})
	const { reset, formState } = form

	// The profile arrives after the first render; fill the form once it does, unless they've started typing.
	useEffect(() => {
		if (profile && !formState.isDirty) reset({ name: profile.displayName, username: profile.username ?? '' })
	}, [profile, formState.isDirty, reset])

	if (!user || !profile) return null

	const submit = form.handleSubmit(async values => {
		try {
			if (values.name.trim() !== profile.displayName) await saveDisplayName(user.uid, values.name)
			await claimUsername(user.uid, profile.username, values.username)
			reset(values)
			toast.success('Profile saved')
		} catch (err) {
			if (err instanceof UsernameTakenError)
				return form.setError('username', { message: 'That username is taken. Try another.' })
			console.error(err)
			toast.error('Couldn’t save your profile. Try again.')
		}
	})

	return (
		<form onSubmit={submit} noValidate>
			<FieldGroup>
				<div className="flex items-center gap-4">
					<UserAvatar name={profile.displayName} photo={profile.photoURL} size="lg" />
					<p className="text-sm text-muted-foreground">
						{profile.photoURL
							? 'Your photo comes from your Google account.'
							: 'Sign in with Google to use your Google photo. Until then, your initials stand in.'}
					</p>
				</div>
				<Controller
					control={form.control}
					name="name"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="settings-name">Name</FieldLabel>
							<Input id="settings-name" autoComplete="name" aria-invalid={fieldState.invalid} {...field} />
							<FieldDescription>How you appear to the people in your movie nights.</FieldDescription>
							<FieldError errors={[fieldState.error]} />
						</Field>
					)}
				/>
				<Controller
					control={form.control}
					name="username"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="settings-username">Username</FieldLabel>
							<InputGroup>
								<InputGroupAddon>@</InputGroupAddon>
								<InputGroupInput
									id="settings-username"
									autoComplete="username"
									spellCheck={false}
									aria-invalid={fieldState.invalid}
									{...field}
								/>
							</InputGroup>
							<FieldDescription>Hosts invite you by this name.</FieldDescription>
							<FieldError errors={[fieldState.error]} />
						</Field>
					)}
				/>
				<div>
					<Button type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
						{formState.isSubmitting && <Spinner />} Save profile
					</Button>
				</div>
			</FieldGroup>
		</form>
	)
}
