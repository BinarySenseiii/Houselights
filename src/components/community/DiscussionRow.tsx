import { timeAgo } from '@/components/social/ActivityItem'
import { Discussion, discussionHref } from '@/features/community/firestore'
import { initialsOf } from '@/features/profile/types'
import { Avatar, Badge, Group, Text } from '@mantine/core'
import Link from 'next/link'
import React from 'react'
import { BsBarChartLine, BsChatLeft } from 'react-icons/bs'

const DiscussionRow = ({ discussion: d, showMovie = true }: { discussion: Discussion; showMovie?: boolean }) => (
	<li className="flex gap-4 py-4" style={{ borderBottom: '1px solid var(--rr-line)' }}>
		<Avatar src={d.authorPhoto || undefined} radius="xl" size={40} imageProps={{ referrerPolicy: 'no-referrer' }} className="shrink-0">
			{initialsOf(d.authorName)}
		</Avatar>
		<div className="min-w-0 flex-1">
			<Link href={discussionHref(d.id)} className="no-underline">
				<Text fw={700} size="lg" className="leading-snug hover:underline" color="var(--rr-text)">
					{d.title}
				</Text>
			</Link>
			<Group spacing={10} mt={4}>
				<Text size="xs" color="dimmed">
					{d.authorName}
					{d.lastActivityAt ? ` · active ${timeAgo(d.lastActivityAt.toDate())}` : ''}
				</Text>
				{showMovie && d.movieTitle && (
					<Badge variant="outline" color="gray" size="sm" radius="sm">
						{d.movieTitle}
					</Badge>
				)}
				{d.poll && (
					<Badge variant="outline" color="gray" size="sm" radius="sm" leftSection={<BsBarChartLine size={10} />}>
						Poll
					</Badge>
				)}
			</Group>
		</div>
		<Group spacing={6} className="shrink-0 self-center" aria-label={`${d.commentCount} comments`} style={{ color: 'var(--rr-muted)' }}>
			<BsChatLeft size={14} />
			<Text size="sm" fw={600}>
				{d.commentCount}
			</Text>
		</Group>
	</li>
)

export default DiscussionRow
