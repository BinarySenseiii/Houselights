import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	plugins: [react()],
	resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
	test: {
		setupFiles: ['./vitest.setup.ts'],
		restoreMocks: true,
		coverage: { include: ['src/features/**', 'src/server/**', 'src/lib/**'] },
		projects: [
			{
				extends: true,
				test: {
					name: 'logic',
					environment: 'node',
					include: ['src/**/*.test.ts'],
					exclude: ['src/**/*.rules.test.ts'],
				},
			},
			{ extends: true, test: { name: 'hooks', environment: 'jsdom', include: ['src/**/*.test.tsx'] } },
		],
	},
})
