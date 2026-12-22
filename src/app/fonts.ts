import localFont from 'next/font/local'

export const displayFont = localFont({
	src: [
		{ path: './fonts/big-shoulders-display-latin-wght-normal.woff2', weight: '100 900', style: 'normal' },
		{ path: './fonts/big-shoulders-display-latin-ext-wght-normal.woff2', weight: '100 900', style: 'normal' },
	],
	variable: '--font-display',
	display: 'swap',
	fallback: ['Impact', 'Arial Narrow', 'sans-serif'],
})

export const textFont = localFont({
	src: [
		{ path: './fonts/instrument-sans-latin-wght-normal.woff2', weight: '400 700', style: 'normal' },
		{ path: './fonts/instrument-sans-latin-ext-wght-normal.woff2', weight: '400 700', style: 'normal' },
		{ path: './fonts/instrument-sans-latin-wght-italic.woff2', weight: '400 700', style: 'italic' },
	],
	variable: '--font-text',
	display: 'swap',
	fallback: ['ui-sans-serif', 'system-ui', 'sans-serif'],
})
