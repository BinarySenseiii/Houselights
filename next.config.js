/** @type {import('next').NextConfig} */

const nextConfig = {
	swcMinify: true,
	reactStrictMode: false,
	// Server-only: never sent to the browser. TMDB_API_KEY is preferred; NEXT_PUBLIC_API_KEY is the old name.
	serverRuntimeConfig: {
		tmdbKey: process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_API_KEY,
	},
	images: {
		remotePatterns: [
			{
				protocol: 'https',
				hostname: 'yts.mx',
			},
			{
				protocol: 'https',
				hostname: 'yts.pw',
			},
			{
				protocol: 'https',
				hostname: '**.yts.pw',
			},
			{
				protocol: 'https',
				hostname: 'image.tmdb.org',
			},

			{
				protocol: 'http',
				hostname: 'image.tmdb.org',
			},
			{
				protocol: 'https',
				hostname: 'otoa-website.s3.us-east-2.amazonaws.com',
			},
			{
				protocol: 'https',
				hostname: 'lh3.googleusercontent.com',
			},
		],
	},
}

module.exports = nextConfig
