import { Anchor, Group, Stack, Text, Title, Tooltip } from '@mantine/core'
import Image from 'next/image'
import React, { useMemo } from 'react'

export interface WatchProvider {
	provider_id: number
	provider_name: string
	logo_path: string
}

/** One country's options from TMDB's watch/providers data (sourced from JustWatch). */
export interface WatchProviderRegion {
	link: string
	flatrate?: WatchProvider[]
	free?: WatchProvider[]
	ads?: WatchProvider[]
	rent?: WatchProvider[]
	buy?: WatchProvider[]
}

const KINDS: { key: keyof Omit<WatchProviderRegion, 'link'>; label: string }[] = [
	{ key: 'flatrate', label: 'Stream' },
	{ key: 'free', label: 'Free' },
	{ key: 'ads', label: 'With ads' },
	{ key: 'rent', label: 'Rent' },
	{ key: 'buy', label: 'Buy' },
]

/** The visitor's region from the browser language ("en-GB" -> "GB"), falling back to the US. */
const browserRegion = () => {
	if (typeof navigator === 'undefined') return 'US'
	const tag = navigator.languages?.find(l => /-[A-Z]{2}$/i.test(l)) ?? navigator.language
	return tag?.split('-')[1]?.toUpperCase() ?? 'US'
}

/**
 * Legal places to watch, from TMDB's JustWatch data. Each service links to the JustWatch page for the
 * title, which in turn links to the service, as TMDB's terms ask.
 */
const WhereToWatch = ({ providers, title }: { providers?: Record<string, WatchProviderRegion>; title: string }) => {
	const region = useMemo(() => {
		if (!providers) return null
		const preferred = browserRegion()
		const code = providers[preferred] ? preferred : providers.US ? 'US' : Object.keys(providers)[0]
		return code ? { code, data: providers[code] } : null
	}, [providers])

	return (
		<section aria-label="Where to watch">
			<Title order={3} mb="sm">
				Where to watch
			</Title>
			{!region ? (
				<Text size="sm" color="dimmed">
					No streaming, rental or purchase options are listed for {title} yet.
				</Text>
			) : (
				<Stack spacing="sm">
					{KINDS.filter(k => region.data[k.key]?.length).map(k => (
						<div key={k.key} className="flex items-center gap-3 flex-wrap">
							<Text size="sm" color="dimmed" w={70}>
								{k.label}
							</Text>
							<Group spacing={8}>
								{(region.data[k.key] as WatchProvider[]).slice(0, 8).map(p => (
									<Tooltip key={p.provider_id} label={p.provider_name} withArrow>
										<a href={region.data.link} target="_blank" rel="noopener noreferrer" aria-label={`${k.label} on ${p.provider_name}`}>
											<Image
												src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
												alt=""
												width={36}
												height={36}
												className="rounded-md block"
											/>
										</a>
									</Tooltip>
								))}
							</Group>
						</div>
					))}
					<Text size="xs" color="dimmed">
						Availability in {region.code}, from{' '}
						<Anchor href="https://www.justwatch.com" target="_blank" rel="noopener noreferrer" size="xs">
							JustWatch
						</Anchor>
						.
					</Text>
				</Stack>
			)}
		</section>
	)
}

export default WhereToWatch
