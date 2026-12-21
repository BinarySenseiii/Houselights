import { getBackdropImage, getSmallPosterImage } from '@/api/config'
import { RatingBadge } from '@/components/ui'
import { discoverMovies } from '@/features/discover/api'
import { DiscoverFilters, countActive } from '@/features/discover/filters'
import { ROULETTE_FILTERS, pickRandom, roulettePage } from '@/features/discover/presets'
import { tmdbTitleHref } from '@/features/movies/snapshot'
import { ITmdbListItem } from '@/types/movie-types'
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React, { useState } from 'react'
import { BsShuffle } from 'react-icons/bs'

/** Picks one random film, from the current filters when there are any. */
const Roulette = ({ filters }: { filters: DiscoverFilters }) => {
	const [pick, setPick] = useState<ITmdbListItem | null>(null)
	const [spinning, setSpinning] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const pool = countActive(filters) ? filters : ROULETTE_FILTERS

	const spin = async () => {
		setSpinning(true)
		setError(null)
		try {
			const first = await discoverMovies(pool, 1)
			const page = roulettePage(first.total_pages)
			const results = page === 1 ? first : await discoverMovies(pool, page)
			const candidates = results.results.filter(m => m.poster_path && m.id !== pick?.id)
			const next = pickRandom(candidates)
			if (!next) setError('Nothing matches these filters. Loosen them and spin again.')
			setPick(next ?? null)
		} catch {
			setError('Couldn’t reach the movie catalogue. Try again.')
		} finally {
			setSpinning(false)
		}
	}

	const year = pick?.release_date?.slice(0, 4)

	return (
		<Paper
			radius="md"
			p={{ base: 'md', sm: 'xl' }}
			className="relative overflow-hidden"
			sx={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}
		>
			{pick?.backdrop_path && (
				<div
					aria-hidden
					className="absolute inset-0 bg-cover bg-center opacity-25"
					style={{ backgroundImage: `url(${getBackdropImage(pick.backdrop_path)})` }}
				/>
			)}
			<div className="relative flex flex-col sm:flex-row gap-6 items-start sm:items-center">
				{pick && (
					<Link href={tmdbTitleHref(pick.id)} className="shrink-0" aria-label={`Open ${pick.title}`}>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							src={getSmallPosterImage(pick.poster_path)}
							alt=""
							width={112}
							height={168}
							className="rounded-md object-cover shadow-lg"
							style={{ width: 112, height: 168 }}
						/>
					</Link>
				)}
				<Stack spacing={6} className="flex-1 min-w-0" aria-live="polite">
					<Text size="xs" fw={700} color="dimmed">
						Movie roulette
					</Text>
					{pick ? (
						<>
							<Title order={3} className="rr-display text-3xl">
								{pick.title}
							</Title>
							<Group spacing="sm">
								{year && <Text color="dimmed">{year}</Text>}
								<RatingBadge value={pick.vote_average} />
							</Group>
						</>
					) : (
						<>
							<Title order={3} className="rr-display text-3xl">
								Can’t decide?
							</Title>
							<Text color="dimmed" size="sm" maw={520}>
								{countActive(filters)
									? 'Spin for a random film that matches your filters.'
									: 'Spin for a random, well-liked film. Set filters first to narrow the draw.'}
							</Text>
						</>
					)}
					{error && (
						<Text size="sm" color="red">
							{error}
						</Text>
					)}
				</Stack>
				<Group spacing="xs" className="shrink-0">
					{pick && (
						<Button component={Link} href={tmdbTitleHref(pick.id)} variant="default">
							Open
						</Button>
					)}
					<Button leftIcon={<BsShuffle size={15} />} onClick={spin} loading={spinning} loaderPosition="left">
						{pick ? 'Spin again' : 'Spin'}
					</Button>
				</Group>
			</div>
		</Paper>
	)
}

export default Roulette
