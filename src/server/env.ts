import 'server-only'
import { z } from 'zod'

const optional = z.string().min(1).optional()

const schema = z.object({
	TMDB_API_KEY: optional,
	KLIPY_API_KEY: optional,
	GROQ_API_KEY: optional,
	GROQ_MODELS: optional,
	OPENROUTER_API_KEY: optional,
	OPENROUTER_MODEL: optional,
	AI_BASE_URL: z.url().optional(),
	AI_MODEL: optional,
	AI_API_KEY: optional,
})

export type ServerEnv = z.infer<typeof schema>

const read = (name: keyof ServerEnv) => process.env[name] || undefined

export const serverEnv: ServerEnv = schema.parse({
	TMDB_API_KEY: read('TMDB_API_KEY'),
	KLIPY_API_KEY: read('KLIPY_API_KEY'),
	GROQ_API_KEY: read('GROQ_API_KEY'),
	GROQ_MODELS: read('GROQ_MODELS'),
	OPENROUTER_API_KEY: read('OPENROUTER_API_KEY'),
	OPENROUTER_MODEL: read('OPENROUTER_MODEL'),
	AI_BASE_URL: read('AI_BASE_URL'),
	AI_MODEL: read('AI_MODEL'),
	AI_API_KEY: read('AI_API_KEY'),
})
