import ActivityItem from '@/components/social/ActivityItem'
import FollowButton from '@/components/social/FollowButton'
import Meta from '@/components/Seo'
import { EmptyState, SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { suggestActors } from '@/features/social/feed'
import { useActivityOf, useRecentActivity } from '@/features/social/hooks'
import { useSocial } from '@/features/social/SocialProvider'
import PageShell from '@/layout/PageShell'
import { Avatar, Button, Group, Paper, Skeleton, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React, { useMemo } from 'react'
import { BsPeople } from 'react-icons/bs'

const PeopleToFollow = () => {
	const { user } = useAuth()
	const { following, blocked } = useSocial()
	const recent = useRecentActivity(!!user)
	const people = useMemo(() => {
		const exclude = new Set([...Array.from(following), ...Array.from(blocked), user?.uid ?? ''])
		return suggestActors(recent, exclude)
	}, [recent, following, blocked, user])
	if (!people.length) return null
	return (
		<Paper p="lg" radius="md" sx={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
			<Title order={3} mb={4}>
				People to follow
			</Title>
			<Text size="sm" color="dimmed" mb="md">
				Active on ReelRiot lately.
			</Text>
			<Stack spacing={10}>
				{people.map(p => (
					<Group key={p.actorUid} position="apart" noWrap>
						<Link href={p.actorUsername ? `/u/${p.actorUsername}` : '#'} className="flex items-center gap-3 min-w-0 no-underline">
							<Avatar src={p.actorPhoto || undefined} radius="xl" size={36} imageProps={{ referrerPolicy: 'no-referrer' }}>
								{initialsOf(p.actorName)}
							</Avatar>
							<div className="min-w-0">
								<Text size="sm" fw={600} lineClamp={1} color="var(--rr-text)">
									{p.actorName}
								</Text>
								{p.actorUsername && (
									<Text size="xs" color="dimmed">
										@{p.actorUsername}
									</Text>
								)}
							</div>
						</Link>
						<FollowButton uid={p.actorUid} username={p.actorUsername} name={p.actorName} size="xs" />
					</Group>
				))}
			</Stack>
		</Paper>
	)
}

export default function FeedPage() {
	const { user, loading: authLoading } = useAuth()
	const { following, loading: socialLoading } = useSocial()
	const uids = useMemo(() => Array.from(following), [following])
	const feed = useActivityOf(uids)

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Feed" />
				<SignInPrompt title="Your feed" body="Sign in and follow people to see what they watch, review and collect." />
			</PageShell>
		)
	}

	const loading = authLoading || socialLoading || feed.loading

	return (
		<PageShell title="Feed" description="What the people you follow have been watching, reviewing and collecting.">
			<Meta title="Feed" />
			<div className="grid gap-10 lg:grid-cols-[1fr_320px]">
				<section aria-label="Activity" className="min-w-0">
					{loading ? (
						<Stack>
							{Array.from({ length: 5 }).map((_, i) => (
								<Skeleton key={i} height={72} />
							))}
						</Stack>
					) : feed.error ? (
						<EmptyState title="Couldn’t load your feed" body="Check your connection and refresh the page." />
					) : !uids.length ? (
						<EmptyState
							icon={<BsPeople />}
							title="You’re not following anyone yet"
							body="Follow people from their profile and what they watch, review and collect shows up here. The community is a good place to find them."
							action={
								<Button component={Link} href="/community" variant="default">
									Browse the community
								</Button>
							}
						/>
					) : feed.items.length ? (
						<div>
							{feed.items.map(item => (
								<ActivityItem key={item.id} item={item} />
							))}
						</div>
					) : (
						<EmptyState
							icon={<BsPeople />}
							title="Nothing new yet"
							body="The people you follow haven’t reviewed, watched or collected anything lately."
						/>
					)}
				</section>
				<aside aria-label="People to follow">
					<PeopleToFollow />
				</aside>
			</div>
		</PageShell>
	)
}
