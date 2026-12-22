import { z } from 'zod'
import { DISPLAY_NAME_MAX, normaliseUsername, validateUsername } from '@/features/profile/profile'

export const PASSWORD_MIN = 8

const email = z.email('Enter a valid email address.').trim().max(254)

export const signInSchema = z.object({
	email,
	password: z.string().min(1, 'Enter your password.'),
})

export const signUpSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, 'Tell us what to call you.')
		.max(DISPLAY_NAME_MAX, `Keep it under ${DISPLAY_NAME_MAX} characters.`),
	username: z
		.string()
		.transform(normaliseUsername)
		.superRefine((value, ctx) => {
			const problem = validateUsername(value)
			if (problem) ctx.addIssue({ code: 'custom', message: problem })
		}),
	email,
	password: z
		.string()
		.min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
		.max(128, 'That password is too long.')
		.refine(v => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number.'),
})

export const resetSchema = z.object({ email })

export type SignInValues = z.infer<typeof signInSchema>
export type SignUpValues = z.input<typeof signUpSchema>
export type ResetValues = z.infer<typeof resetSchema>

/** The settings form: the same name and username rules as signing up. */
export const profileSchema = signUpSchema.pick({ name: true, username: true })
export type ProfileValues = z.input<typeof profileSchema>
