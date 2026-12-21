import DiscussionRow from '@/components/community/DiscussionRow'
import Meta from '@/components/Seo'
import { EmptyState } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { useDiscussions } from '@/features/community/hooks'
import PageShell from '@/layout/PageShell'
import { Button, SegmentedControl, Skeleton, Stack } from '@mantine/core'
import Link from 'next/link'
import React, { useState } from 'react'
import { BsChatSquareText, BsPlusLg } from 'react-icons/bs'

type Filter = 'all' | 'polls' | 'movies'

export default function CommunityPage() {
	const { user, signIn } = useAuth()
	const { discussions, loading, error } = useDiscussions()
	const [filter, setFilter] = useState<Filter>('all')
	const shown = discussions.filter(d => (filter === 'polls' ? !!d.poll : filter === 'movies' ? !!d.movieId : true))

	const start = user ? (
		<Button component={Link} href="/community/new" leftIcon={<BsPlusLg size={13} />}>
			Start a discussion
		</Button>
	) : (
		<Button onClick={signIn}>Sign in to post</Button>
	)

	return (
		<PageShell title="Community" description="Talk films: questions, hot takes, polls and recommendations." actions={start}>
			<Meta title="Community" />
			<SegmentedControl
				value={filter}
				onChange={v => setFilter(v as Filter)}
				data={[
					{ value: 'all', label: 'Latest' },
					{ value: 'polls', label: 'Polls' },
					{ value: 'movies', label: 'About a movie' },
				]}
				mb="md"
				aria-label="Filter discussions"
			/>
			{loading ? (
				<Stack>
					{Array.from({ length: 5 }).map((_, i) => (
						<Skeleton key={i} height={64} />
					))}
				</Stack>
			) : error ? (
				<EmptyState title="Couldn’t load discussions" body="Check your connection and refresh the page." />
			) : shown.length ? (
				<ul className="m-0 p-0 list-none">
					{shown.map(d => (
						<DiscussionRow key={d.id} discussion={d} />
					))}
				</ul>
			) : (
				<EmptyState
					icon={<BsChatSquareText />}
					title={filter === 'all' ? 'No discussions yet' : 'Nothing here yet'}
					body="Start one: ask for a recommendation, run a poll, or pick a fight about an ending."
					action={start}
				/>
			)}
		</PageShell>
	)
}
