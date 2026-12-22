import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV !== 'production'

/**
 * Content Security Policy: only the services Houselights talks to. Firebase (auth, Firestore), Google
 * sign-in's popup, YouTube's player, TMDB images, chat media (KLIPY, Noto emoji) and custom video files,
 * which may be on any https host.
 */
const csp = [
	"default-src 'self'",
	`script-src 'self' 'unsafe-inline' https://apis.google.com https://www.youtube.com https://s.ytimg.com${isDev ? " 'unsafe-eval'" : ''}`,
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob: https:",
	"media-src 'self' blob: https:",
	"font-src 'self' data:",
	[
		"connect-src 'self'",
		'https://*.googleapis.com',
		'https://*.firebaseio.com',
		'wss://*.firebaseio.com',
		'https://*.firebaseapp.com',
		isDev ? 'ws: http://localhost:*' : '',
	]
		.filter(Boolean)
		.join(' '),
	'frame-src https://*.firebaseapp.com https://accounts.google.com https://www.youtube-nocookie.com https://www.youtube.com',
	"worker-src 'self' blob:",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'self'",
	isDev ? '' : 'upgrade-insecure-requests',
]
	.filter(Boolean)
	.join('; ')

const securityHeaders = [
	{ key: 'Content-Security-Policy', value: csp },
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{ key: 'X-Frame-Options', value: 'SAMEORIGIN' },
	// The microphone is for voice notes in chat; nothing else is needed.
	{ key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), browsing-topics=(), payment=()' },
	{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
	// Google sign-in opens a popup that must be able to report back to this window.
	{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
]

const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: true,
	poweredByHeader: false,
	reactStrictMode: true,
	images: {
		remotePatterns: [
			{ protocol: 'https', hostname: 'image.tmdb.org', pathname: '/t/p/**' },
			{ protocol: 'https', hostname: 'lh3.googleusercontent.com' },
		],
		// TMDB serves its own sized images; the custom loader picks the nearest size instead of re-encoding.
		loader: 'custom',
		loaderFile: './src/lib/image-loader.ts',
	},
	async headers() {
		return [{ source: '/:path*', headers: securityHeaders }]
	},
	turbopack: {
		rules: {
			'*.css': {
				loaders: ['@tailwindcss/turbopack'],
				as: '*.css',
			},
		},
	},
}

export default nextConfig
