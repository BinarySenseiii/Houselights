import { getTmdbData } from '@/api/client'
import { getSmallPosterImage } from '@/api/config'
import { PickedMovie } from '@/features/nights/firestore'
import { ITmdbList } from '@/types/movie-types'
import { Loader, Text, TextInput, UnstyledButton } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import Image from 'next/image'
import React, { useState } from 'react'
import { BsPlus, BsSearch } from 'react-icons/bs'

/** Search TMDB for a movie to add to the shortlist. */
const MovieSearch = ({ onPick, disabledIds }: { onPick: (movie: PickedMovie) => void; disabledIds: Set<string> }) => {
	const [value, setValue] = useState('')
	const [q] = useDebouncedValue(value.trim(), 300)
	const results = useQuery({
		queryKey: ['tmdb/search/movie', q],
		queryFn: () => getTmdbData<ITmdbList>('/search/movie', { params: { query: q, include_adult: false } }),
		enabled: q.length >= 2,
		select: d => d.results.slice(0, 6),
	})

	return (
		<div className="relative">
			<TextInput
				icon={<BsSearch size={14} />}
				rightSection={results.isFetching ? <Loader size="xs" /> : null}
				placeholder="Suggest a movie"
				aria-label="Search for a movie to suggest"
				value={value}
				onChange={e => setValue(e.currentTarget.value)}
			/>
			{q.length >= 2 && results.data && (
				<ul className="m-0 p-1 mt-1 rounded-md" style={{ background: 'var(--rr-raised)', border: '1px solid var(--rr-line)' }} aria-label="Search results">
					{results.data.length === 0 && (
						<li className="list-none px-2 py-2">
							<Text size="sm" color="dimmed">
								No movies match “{q}”.
							</Text>
						</li>
					)}
					{results.data.map(m => {
						const id = String(m.id)
						const year = m.release_date ? Number(m.release_date.slice(0, 4)) : null
						const taken = disabledIds.has(id)
						return (
							<li key={m.id} className="list-none">
								<UnstyledButton
									className="w-full flex items-center gap-3 px-2 py-1.5 rounded hover:bg-[var(--rr-surface)]"
									disabled={taken}
									onClick={() => {
										onPick({ tmdbId: id, title: m.title, year, poster: getSmallPosterImage(m.poster_path) })
										setValue('')
									}}
								>
									<div className="relative shrink-0 w-[30px] h-[45px] overflow-hidden rounded-sm" style={{ background: 'var(--rr-surface)' }}>
										{m.poster_path && <Image fill src={getSmallPosterImage(m.poster_path)} alt="" sizes="30px" className="object-cover" />}
									</div>
									<div className="min-w-0 flex-1">
										<Text size="sm" fw={600} lineClamp={1}>
											{m.title}
										</Text>
										<Text size="xs" color="dimmed">
											{year ?? 'Year unknown'}
										</Text>
									</div>
									<Text size="xs" color="dimmed" className="shrink-0 flex items-center gap-1">
										{taken ? 'On the list' : (
											<>
												<BsPlus size={16} /> Add
											</>
										)}
									</Text>
								</UnstyledButton>
							</li>
						)
					})}
				</ul>
			)}
		</div>
	)
}

export default MovieSearch
