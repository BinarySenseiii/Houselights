import { seoConfig } from '@/config'
import { DefaultSeo } from 'next-seo'
import Head from 'next/head'

type IMetaProps = {
	title?: string
	description?: string
	canonical?: string
	/** The title and description link previews show (WhatsApp, social media). Defaults to the site's. */
	share?: { title: string; description: string }
}

const Meta = ({ share, ...props }: IMetaProps) => {
	return (
		<>
			<Head>
				<meta name="theme-color" content="#333" />
			</Head>
			<DefaultSeo {...seoConfig} {...props} openGraph={share ? { ...seoConfig.openGraph, ...share, type: 'website' } : seoConfig.openGraph} />
		</>
	)
}

export default Meta
