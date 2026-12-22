'use client'

import { Check, Film, Plus, Search } from 'lucide-react'
import Image from 'next/image'
import { useId, useState } from 'react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { type PickedMovie } from '@/features/movie-night/night-repository'
import { posterUrl, type MovieSummary } from '@/features/movies/movie'
import { useMovieSearch } from '@/features/movies/use-movie-search'

export const toPickedMovie = (m: MovieSummary): PickedMovie => ({
	tmdbId: String(m.id),
	title: m.title,
	year: m.year,
	poster: posterUrl(m.posterPath, 'w185') ?? '',
})

/** Search TMDB and add a film to the shortlist. Films already on it are marked. */
export function MoviePicker({
	onPick,
	taken,
}: {
	onPick: (movie: PickedMovie) => Promise<void> | void
	taken: Set<string>
}) {
	const [query, setQuery] = useState('')
	const [adding, setAdding] = useState<number | null>(null)
	const listId = useId()
	const search = useMovieSearch(query)
	const results = search.data ?? []
	const open = query.trim().length >= 2

	return (
		<div className="relative">
			<InputGroup className="h-11">
				<InputGroupAddon>{search.isFetching ? <Spinner /> : <Search />}</InputGroupAddon>
				<InputGroupInput
					type="search"
					value={query}
					onChange={e => setQuery(e.target.value)}
					placeholder="Suggest a film: search by title"
					aria-label="Search for a film to suggest"
					aria-expanded={open}
					aria-controls={listId}
					maxLength={100}
					onKeyDown={e => e.key === 'Escape' && setQuery('')}
				/>
			</InputGroup>
			{open && (
				<div
					id={listId}
					className="absolute inset-x-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-lg border bg-popover p-1 shadow-xl"
					role="listbox"
					aria-label="Films"
				>
					{search.isError ? (
						<p className="px-3 py-4 text-sm text-muted-foreground">
							Search isn’t working right now. Try again in a moment.
						</p>
					) : !search.isFetching && results.length === 0 ? (
						<p className="px-3 py-4 text-sm text-muted-foreground">No films match “{query.trim()}”.</p>
					) : (
						results.map(m => {
							const already = taken.has(String(m.id))
							const poster = posterUrl(m.posterPath, 'w92')
							return (
								<button
									key={m.id}
									type="button"
									role="option"
									aria-selected={false}
									disabled={already || adding !== null}
									onClick={async () => {
										setAdding(m.id)
										try {
											await onPick(toPickedMovie(m))
											setQuery('')
										} finally {
											setAdding(null)
										}
									}}
									className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent disabled:cursor-default disabled:opacity-60"
								>
									<span className="relative h-12 w-8 shrink-0 overflow-hidden rounded-sm bg-muted">
										{poster ? (
											<Image src={poster} alt="" fill sizes="32px" className="object-cover" />
										) : (
											<Film className="m-auto mt-3.5 size-4 text-muted-foreground" />
										)}
									</span>
									<span className="min-w-0 flex-1">
										<span className="block truncate text-sm font-medium">{m.title}</span>
										<span className="block text-xs text-muted-foreground">{m.year ?? 'Year unknown'}</span>
									</span>
									{adding === m.id ? (
										<Spinner />
									) : already ? (
										<Check className="size-4 text-primary" aria-label="Already on the shortlist" />
									) : (
										<Plus className="size-4" aria-hidden />
									)}
								</button>
							)
						})
					)}
				</div>
			)}
		</div>
	)
}
