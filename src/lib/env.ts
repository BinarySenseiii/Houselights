import { z } from 'zod'

/**
 * Environment variables, checked once. Public values (NEXT_PUBLIC_*) are inlined into the browser bundle by
 * Next.js, so each one is read by name. Server-only values live in `@/server/env`.
 */
const publicSchema = z.object({
	NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3000'),
	NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1).optional(),
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1).optional(),
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1).optional(),
	NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
	NEXT_PUBLIC_FIREBASE_SENDER_ID: z.string().optional(),
	NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1).optional(),
})

const parsed = publicSchema.safeParse({
	NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
	NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || undefined,
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || undefined,
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || undefined,
	NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || undefined,
	NEXT_PUBLIC_FIREBASE_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID || undefined,
	NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || undefined,
})

if (!parsed.success) {
	throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`)
}

export const env = parsed.data

export const siteUrl = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')

/** Whether Firebase is configured. Without it the marketing pages still work; sign-in explains what's missing. */
export const isFirebaseConfigured = Boolean(
	env.NEXT_PUBLIC_FIREBASE_API_KEY && env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && env.NEXT_PUBLIC_FIREBASE_APP_ID,
)
