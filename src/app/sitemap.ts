import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/env'

/** The public pages. Film pages are reached through discovery rather than listed one by one. */
export default function sitemap(): MetadataRoute.Sitemap {
	return [
		{ url: siteUrl, changeFrequency: 'weekly', priority: 1 },
		{ url: `${siteUrl}/discover`, changeFrequency: 'daily', priority: 0.8 },
		{ url: `${siteUrl}/sign-up`, changeFrequency: 'yearly', priority: 0.5 },
		{ url: `${siteUrl}/sign-in`, changeFrequency: 'yearly', priority: 0.3 },
	]
}
