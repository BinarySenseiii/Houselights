import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: 'Houselights',
		short_name: 'Houselights',
		description: 'Plan movie nights with friends, vote on the film, and watch together in sync.',
		start_url: '/nights',
		display: 'standalone',
		background_color: '#120d10',
		theme_color: '#120d10',
		icons: [
			{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
			{ src: '/apple-icon', sizes: '180x180', type: 'image/png' },
		],
	}
}
