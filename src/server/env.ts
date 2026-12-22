import 'server-only'
import { z } from 'zod'

/** Server-only secrets. Importing this from a client component fails the build. */
const schema = z.object({
	TMDB_API_KEY: z.string().min(1).optional(),
	KLIPY_API_KEY: z.string().min(1).optional(),
})

export const serverEnv = schema.parse({
	TMDB_API_KEY: process.env.TMDB_API_KEY || undefined,
	KLIPY_API_KEY: process.env.KLIPY_API_KEY || undefined,
})
