import type { Metadata, Viewport } from 'next'
import { type ReactNode } from 'react'
import { AppProviders } from '@/components/providers/app-providers'
import { siteUrl } from '@/lib/env'
import { displayFont, textFont } from './fonts'
import './globals.css'

const description =
	'Host movie nights with friends wherever they are: set a date, shortlist and vote on the film, then press play together, in sync, with the chat right beside it.'

export const metadata: Metadata = {
	metadataBase: new URL(siteUrl),
	title: { default: 'Houselights: movie nights with friends', template: '%s · Houselights' },
	description,
	applicationName: 'Houselights',
	keywords: ['movie night', 'watch party', 'watch together', 'film club', 'movies with friends'],
	openGraph: {
		type: 'website',
		siteName: 'Houselights',
		title: 'Houselights: movie nights with friends',
		description,
		url: '/',
	},
	twitter: { card: 'summary_large_image', title: 'Houselights: movie nights with friends', description },
	formatDetection: { telephone: false },
}

export const viewport: Viewport = {
	themeColor: [
		{ media: '(prefers-color-scheme: dark)', color: '#120d10' },
		{ media: '(prefers-color-scheme: light)', color: '#f6f3f1' },
	],
	colorScheme: 'dark light',
}

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning className={`${displayFont.variable} ${textFont.variable}`}>
			<body className="min-h-dvh font-sans">
				<a
					href="#main"
					className="sr-only z-[200] rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
				>
					Skip to content
				</a>
				<AppProviders>{children}</AppProviders>
			</body>
		</html>
	)
}
