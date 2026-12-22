'use client'

import { Search, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { MOVIE_LISTS, type Genre } from '@/features/movies/movie'
import { cn } from '@/lib/utils'

const SEARCH_DELAY_MS = 350

export function DiscoverControls({ genres }: { genres: Genre[] }) {
	const router = useRouter()
	const pathname = usePathname()
	const params = useSearchParams()
	const [pending, startTransition] = useTransition()
	const [q, setQ] = useState(params.get('q') ?? '')
	const list = params.get('list') ?? 'trending-week'
	const genre = params.get('genre') ?? ''

	const update = (next: Record<string, string | null>) => {
		const sp = new URLSearchParams(params.toString())
		for (const [k, v] of Object.entries(next)) {
			if (v) sp.set(k, v)
			else sp.delete(k)
		}
		sp.delete('page')
		startTransition(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ''}`, { scroll: false }))
	}

	const typing = useRef<number | undefined>(undefined)
	useEffect(() => () => window.clearTimeout(typing.current), [])
	const search = (value: string) => {
		setQ(value)
		window.clearTimeout(typing.current)
		typing.current = window.setTimeout(() => {
			if (value.trim() !== (params.get('q') ?? '')) update({ q: value.trim() || null, genre: null })
		}, SEARCH_DELAY_MS)
	}

	const searching = !!(params.get('q') ?? '').trim()

	return (
		<div className="space-y-4">
			<InputGroup className="h-12 max-w-2xl bg-card">
				<InputGroupAddon>{pending ? <Spinner /> : <Search />}</InputGroupAddon>
				<InputGroupInput
					type="search"
					value={q}
					onChange={e => search(e.target.value)}
					placeholder="Search any film by title"
					aria-label="Search films"
					className="text-base"
					maxLength={100}
				/>
				{q && (
					<InputGroupAddon align="inline-end">
						<InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => search('')}>
							<X />
						</InputGroupButton>
					</InputGroupAddon>
				)}
			</InputGroup>
			{!searching && (
				<div className="flex flex-wrap items-center gap-2">
					<nav aria-label="Lists" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
						{MOVIE_LISTS.map(l => (
							<button
								key={l.kind}
								type="button"
								onClick={() => update({ list: l.kind === 'trending-week' ? null : l.kind, genre: null })}
								aria-pressed={!genre && list === l.kind}
								className={cn(
									'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
									!genre && list === l.kind
										? 'border-primary bg-primary text-primary-foreground'
										: 'bg-card hover:bg-accent',
								)}
							>
								{l.label}
							</button>
						))}
					</nav>
					{genres.length > 0 && (
						<Select
							value={genre}
							onValueChange={value => update({ genre: value === 'all' ? null : value, list: null })}
						>
							<SelectTrigger className={cn('w-44 rounded-full bg-card', genre && 'border-primary')} aria-label="Genre">
								<SelectValue placeholder="Any genre" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">Any genre</SelectItem>
								{genres.map(g => (
									<SelectItem key={g.id} value={String(g.id)}>
										{g.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
				</div>
			)}
		</div>
	)
}
