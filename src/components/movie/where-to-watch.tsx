'use client'

import Image from 'next/image'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { logoUrl, type RegionProviders, type WatchProvider } from '@/features/movies/movie'

const regionNames =
	typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'region' }) : null
const nameOf = (code: string) => regionNames?.of(code) ?? code

/** The visitor's region from their browser language ("en-GB" → GB); on the server, none. */
const browserRegion = () => navigator.languages.map(l => l.split('-')[1]?.toUpperCase()).find(Boolean) ?? null
const subscribe = () => () => undefined

/** Where to stream, rent or buy the film in your country (JustWatch data via TMDB). */
export function WhereToWatch({ providers }: { providers: Record<string, RegionProviders> }) {
	const regions = useMemo(() => Object.keys(providers).sort((a, b) => nameOf(a).localeCompare(nameOf(b))), [providers])
	const detected = useSyncExternalStore(subscribe, browserRegion, () => null)
	const [chosen, setChosen] = useState<string | null>(null)
	if (!regions.length)
		return (
			<p className="text-sm text-muted-foreground">
				No streaming, rental or purchase options are listed for this film yet.
			</p>
		)
	const region = chosen ?? (detected && providers[detected] ? detected : providers.US ? 'US' : regions[0])
	const r = providers[region]

	return (
		<div className="space-y-4">
			<Select value={region} onValueChange={setChosen}>
				<SelectTrigger className="w-60" aria-label="Country">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{regions.map(code => (
						<SelectItem key={code} value={code}>
							{nameOf(code)}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<ProviderRow label="Stream" list={r.stream} />
			<ProviderRow label="Rent" list={r.rent} />
			<ProviderRow label="Buy" list={r.buy} />
			{!r.stream.length && !r.rent.length && !r.buy.length && (
				<p className="text-sm text-muted-foreground">Nothing listed in {nameOf(region)}.</p>
			)}
			{r.link && (
				<p className="text-xs text-muted-foreground">
					Availability from{' '}
					<a
						href={r.link}
						target="_blank"
						rel="noopener noreferrer"
						className="underline underline-offset-2 hover:text-foreground"
					>
						JustWatch via TMDB
					</a>
					.
				</p>
			)}
		</div>
	)
}

function ProviderRow({ label, list }: { label: string; list: WatchProvider[] }) {
	if (!list.length) return null
	return (
		<div>
			<p className="mb-2 text-sm font-medium">{label}</p>
			<ul className="flex flex-wrap gap-2">
				{list.map(p => (
					<li key={p.id} title={p.name}>
						{p.logoPath ? (
							<Image
								src={logoUrl(p.logoPath)!}
								alt={p.name}
								width={44}
								height={44}
								className="size-11 rounded-lg ring-1 ring-border"
							/>
						) : (
							<span className="rounded-md border px-2 py-1 text-xs">{p.name}</span>
						)}
					</li>
				))}
			</ul>
		</div>
	)
}
