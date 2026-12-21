import { NOT_FOUND_TEXT, getPosterImage } from '@/api/config'
import { useCredits, useImages } from '@/api/hooks'
import { useTmdbMovieInfo } from '@/api/hooks/useTmdbLists'
import { snapshotFromTmdb } from '@/features/movies/snapshot'
import { Badge, Grid, Group, Skeleton, Spoiler, Stack, Text, Title } from '@mantine/core'
import React, { useEffect, useMemo } from 'react'
import LibraryActions from '../library/LibraryActions'
import RatingBadge from '../ui/RatingBadge'
import MovieCast from './MovieCast'
import MovieLeftContent from './MovieLeftContent'
import MovieDiscussions from '../community/MovieDiscussions'
import MovieRatings from './MovieRatings'
import MovieReviewForm from './MovieReviewForm'
import MovieReviews from './MovieReviews'
import MovieTabs from './MovieTabs'

/** Movie page for titles TMDB knows but YTS doesn't list: everything except the download links. */
const TmdbOnlyMovie = ({ imdbCode, onSnapshot }: { imdbCode: string; onSnapshot?: (s: ReturnType<typeof snapshotFromTmdb>) => void }) => {
	const info = useTmdbMovieInfo(imdbCode)
	const queryArgs = useMemo(() => ({ imdbCode, isTmdbMovie: true }), [imdbCode])
	const credits = useCredits(queryArgs, data => data.cast)
	const images = useImages(queryArgs)
	const movie = info.data
	const snapshot = useMemo(() => (movie ? snapshotFromTmdb(movie, imdbCode) : null), [movie, imdbCode])

	useEffect(() => {
		if (snapshot) onSnapshot?.(snapshot)
	}, [snapshot, onSnapshot])

	if (info.isLoading) {
		return (
			<Grid>
				<Grid.Col md={3}>
					<Skeleton height={420} />
				</Grid.Col>
				<Grid.Col md={9}>
					<Skeleton height={44} width="60%" />
					<Skeleton height={16} mt="md" width="40%" />
					<Skeleton height={120} mt="xl" />
				</Grid.Col>
			</Grid>
		)
	}

	if (!movie || !snapshot) {
		return (
			<Stack py={80} align="center">
				<Title order={2}>We couldn’t find this movie</Title>
				<Text color="dimmed">Check the link, or search for it on the Browse page.</Text>
			</Stack>
		)
	}

	return (
		<Grid className="items-start">
			<MovieLeftContent imdb_code={imdbCode} title={movie.title} posterSrc={getPosterImage(movie.poster_path)} hasDownloads={false} />
			<Grid.Col md={9}>
				<Stack>
					<Stack spacing="xs">
						<Title className="text-3xl md:text-5xl">{movie.title}</Title>
						{movie.tagline && <Text color="dimmed">{movie.tagline}</Text>}
					</Stack>
					<Group spacing={6}>
						{movie.genres.map(g => (
							<Badge key={g.id} variant="filled" size="sm">
								{g.name}
							</Badge>
						))}
					</Group>
					<Group spacing="lg">
						{snapshot.year && <Text>{movie.release_date}</Text>}
						{snapshot.runtime > 0 && <Text>{snapshot.runtime} min</Text>}
						{movie.original_language && <Text tt="uppercase">{movie.original_language}</Text>}
					</Group>
					<MovieRatings movieId={imdbCode} tmdb={movie.vote_average} />
					<LibraryActions movie={snapshot} />
					<Text size="sm" color="dimmed">
						No downloads are listed for this title.
					</Text>
					<MovieCast isTmdbMovie ytsCast={[]} tmdbCast={credits.data} isLoading={credits.isLoading} />
					<Stack spacing={5}>
						<Title order={4}>Overview</Title>
						<Spoiler maxHeight={80} showLabel="Show more" hideLabel="Hide">
							<Text color="gray.5" className="text-sm leading-6 md:text-base">
								{movie.overview || NOT_FOUND_TEXT}
							</Text>
						</Spoiler>
					</Stack>
					<MovieTabs queryArgs={queryArgs} images={images.data} ytsMovieTitle={movie.title} ytsImages={[]} />
					<MovieReviewForm movieId={imdbCode} title={movie.title} poster={snapshot.poster} />
					<MovieReviews queryArgs={queryArgs} imdbCode={imdbCode} />
					<MovieDiscussions movieId={imdbCode} title={movie.title} />
				</Stack>
			</Grid.Col>
		</Grid>
	)
}

export default TmdbOnlyMovie
