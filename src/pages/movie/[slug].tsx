import { getPosterImage } from '@/api/config'
import { useMovie } from '@/api/hooks'
import useTmdbMovie from '@/api/hooks/useTmdbMovie'
import { TMDB_MOVIE_CACHE_KEY, YTS_MOVIE_CACHE_KEY } from '@/api/query-keys'
import { tmdbRequest, ytsRequest } from '@/api/request'
import { MovieLeftContent, MovieRightContent } from '@/components/Movie'
import TmdbOnlyMovie from '@/components/Movie/TmdbOnlyMovie'
import Meta from '@/components/Seo'
import { Container } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { recordView } from '@/features/library/firestore'
import { MovieSnapshot, isImdbId, snapshotFromYts, withTmdbBackdrop } from '@/features/movies/snapshot'
import { Button, Grid, Skeleton } from '@mantine/core'
import { QueryClient, dehydrate } from '@tanstack/react-query'
import { GetServerSideProps, NextPage } from 'next'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useRef } from 'react'
import { FaArrowLeft } from 'react-icons/fa'

/** Records one view per movie per page visit, for "Continue exploring" on the dashboard. */
const useRecordView = () => {
	const { user } = useAuth()
	const recorded = useRef<string | null>(null)
	return useCallback(
		(snapshot: MovieSnapshot) => {
			if (!user || recorded.current === snapshot.movieId) return
			recorded.current = snapshot.movieId
			recordView(user.uid, snapshot).catch(error => console.error('Could not record the view', error))
		},
		[user],
	)
}

const MovieDetailPage: NextPage = () => {
	const router = useRouter()
	const imdbCode = typeof router.query.id === 'string' ? router.query.id : ''

	const { data: ytsMovie, isLoading: ytsLoading } = useMovie(imdbCode)
	const { data: tMovie } = useTmdbMovie(imdbCode)
	const record = useRecordView()

	const isTmdbMovie = !!tMovie && tMovie.length > 0

	const tmdbBackdrop = tMovie?.at(0)?.backdrop_path
	useEffect(() => {
		if (ytsMovie) record(withTmdbBackdrop(snapshotFromYts(ytsMovie), tmdbBackdrop))
	}, [ytsMovie, tmdbBackdrop, record])

	if (!isImdbId(imdbCode)) {
		return (
			<Container className="w-full py-24 text-center">
				<Meta title="Movie not found" />
				<h1 className="rr-display text-4xl">This link is missing a movie id</h1>
			</Container>
		)
	}

	return (
		<Container className="w-full">
			<Meta title={ytsMovie?.title_long ?? tMovie?.at(0)?.title ?? 'Movie'} />
			<Button my="md" size="xs" variant="filled" color="dark" leftIcon={<FaArrowLeft />} onClick={() => router.back()}>
				Back
			</Button>

			{ytsLoading ? (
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
			) : ytsMovie ? (
				<Grid className="items-start">
					<MovieLeftContent
						key={ytsMovie.id}
						imdb_code={ytsMovie.imdb_code}
						title={ytsMovie.title_english ?? ''}
						posterSrc={isTmdbMovie ? getPosterImage(tMovie.at(0)?.poster_path) || ytsMovie.large_cover_image : ytsMovie.large_cover_image ?? ''}
					/>
					<MovieRightContent isTmdbMovie={isTmdbMovie} ytsMovie={ytsMovie} tMovie={tMovie} />
				</Grid>
			) : (
				<TmdbOnlyMovie imdbCode={imdbCode} onSnapshot={record} />
			)}
		</Container>
	)
}

export default MovieDetailPage

export const getServerSideProps: GetServerSideProps = async context => {
	const { id: imdbCode } = context.query
	const queryClient = new QueryClient()

	if (isImdbId(imdbCode)) {
		await queryClient.prefetchQuery([YTS_MOVIE_CACHE_KEY, { imdbCode }], () => ytsRequest.getMovie(imdbCode))
		await queryClient.prefetchQuery([TMDB_MOVIE_CACHE_KEY, { imdbCode }], () => tmdbRequest.getMovieDetails(imdbCode))
	}

	return {
		props: {
			dehydratedState: dehydrate(queryClient),
		},
	}
}
