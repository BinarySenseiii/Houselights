import { tmdbRequest } from '@/api/request'
import Meta from '@/components/Seo'
import { Container } from '@/components/ui'
import { movieHref, slugify } from '@/features/movies/snapshot'
import { Button, Stack, Text, Title } from '@mantine/core'
import { GetServerSideProps } from 'next'
import Link from 'next/link'

/**
 * TMDB lists (trending, upcoming) only carry TMDB ids. This route looks up the IMDb id and
 * redirects to the normal movie page, so every movie has one canonical URL.
 */
export const getServerSideProps: GetServerSideProps = async ({ params }) => {
	const tmdbId = Number(params?.tmdbId)
	if (!Number.isInteger(tmdbId) || tmdbId <= 0) return { notFound: true }
	try {
		const info = await tmdbRequest.getMovieInfo(tmdbId)
		if (info.imdb_id) {
			const year = Number(info.release_date?.slice(0, 4)) || null
			return {
				redirect: { destination: movieHref({ slug: slugify(info.title, year), movieId: info.imdb_id }), permanent: false },
			}
		}
		return { props: { title: info.title } }
	} catch {
		return { notFound: true }
	}
}

const UnlinkedTitle = ({ title }: { title: string }) => (
	<Container className="w-full">
		<Meta title={title} />
		<Stack align="center" spacing="sm" py={140}>
			<Title order={1}>{title}</Title>
			<Text color="dimmed" maw={460} ta="center">
				This title isn’t linked to IMDb yet, so it has no page here. It usually appears once its release is confirmed.
			</Text>
			<Button component={Link} href="/dashboard" mt="md" variant="default">
				Back to dashboard
			</Button>
		</Stack>
	</Container>
)

export default UnlinkedTitle
