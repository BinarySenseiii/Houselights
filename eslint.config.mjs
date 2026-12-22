import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier/flat'

export default defineConfig([
	...nextVitals,
	...nextTs,
	{
		rules: {
			'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
			'@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
			'no-console': ['warn', { allow: ['warn', 'error'] }],
			eqeqeq: ['error', 'smart'],
		},
	},
	{
		// Generated shadcn/ui primitives are kept close to upstream.
		files: ['src/components/ui/**'],
		rules: { '@typescript-eslint/consistent-type-imports': 'off', eqeqeq: 'off' },
	},
	// Formatting is Prettier's job.
	prettier,
	globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),
])
