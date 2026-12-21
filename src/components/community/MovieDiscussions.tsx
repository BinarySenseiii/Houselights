import { useAuth } from '@/features/auth/AuthProvider'
import { useDiscussions } from '@/features/community/hooks'
import { Button, Group, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React from 'react'
import { BsPlusLg } from 'react-icons/bs'
import DiscussionRow from './DiscussionRow'

/** Community threads about one movie, with a way to start one. */
const MovieDiscussions = ({ movieId, title }: { movieId: string; title: string }) => {
	const { user, signIn } = useAuth()
	const { discussions, loading } = useDiscussions(movieId)
	const href = { pathname: '/community/new', query: { movie: movieId, title } }
	return (
		<Stack spacing="xs" mb="xl">
			<Group position="apart" align="flex-end">
				<Title order={3}>Discussions</Title>
				{user ? (
					<Button component={Link} href={href} variant="default" size="xs" leftIcon={<BsPlusLg size={11} />}>
						Start one
					</Button>
				) : (
					<Button variant="default" size="xs" onClick={signIn}>
						Sign in to start one
					</Button>
				)}
			</Group>
			{!loading && !discussions.length ? (
				<Text color="dimmed" size="sm">
					No one has started a discussion about {title} yet.
				</Text>
			) : (
				<ul className="m-0 p-0 list-none">
					{discussions.slice(0, 5).map(d => (
						<DiscussionRow key={d.id} discussion={d} showMovie={false} />
					))}
				</ul>
			)}
		</Stack>
	)
}

export default MovieDiscussions
