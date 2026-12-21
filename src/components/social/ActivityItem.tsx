import { RatingBadge } from '@/components/ui'
import { Activity } from '@/features/social/firestore'
import { initialsOf } from '@/features/profile/types'
import { Avatar, Group, Text } from '@mantine/core'
import Link from 'next/link'
import React from 'react'

const VERB: Record<Activity['type'], string> = {
	review: 'reviewed',
	watched: 'watched',
	favorite: 'added to favourites',
	collection: 'made a collection',
	discussion: 'started a discussion',
}

export const timeAgo = (date: Date) => {
	const s = Math.max(0, (Date.now() - date.getTime()) / 1000)
	if (s < 60) return 'just now'
	if (s < 3600) return `${Math.floor(s / 60)} min ago`
	if (s < 86400) return `${Math.floor(s / 3600)} h ago`
	if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`
	return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** One line of activity: who, what, when, and the movie or collection it was about. */
const ActivityItem = ({ item, showActor = true }: { item: Activity; showActor?: boolean }) => (
	<article className="flex gap-3 py-4" style={{ borderBottom: '1px solid var(--rr-line)' }}>
		{showActor && (
			<Link href={item.actorUsername ? `/u/${item.actorUsername}` : '#'} className="shrink-0" aria-label={item.actorName}>
				<Avatar src={item.actorPhoto || undefined} radius="xl" size={40} imageProps={{ referrerPolicy: 'no-referrer' }}>
					{initialsOf(item.actorName)}
				</Avatar>
			</Link>
		)}
		<div className="min-w-0 flex-1">
			<Text size="sm" className="leading-6">
				{showActor &&
					(item.actorUsername ? (
						<Link href={`/u/${item.actorUsername}`} className="font-semibold text-inherit no-underline hover:underline">
							{item.actorName}
						</Link>
					) : (
						<Text component="span" fw={600}>
							{item.actorName}
						</Text>
					))}{' '}
				<Text component="span" color="dimmed">
					{showActor ? VERB[item.type] : VERB[item.type][0].toUpperCase() + VERB[item.type].slice(1)}
				</Text>{' '}
				<Link href={item.href} className="font-semibold text-inherit no-underline hover:underline">
					{item.subject}
				</Link>
			</Text>
			<Group spacing="sm" mt={2}>
				{item.createdAt && (
					<Text size="xs" color="dimmed">
						{timeAgo(item.createdAt.toDate())}
					</Text>
				)}
				{item.type === 'review' && <RatingBadge value={item.rating} size="xs" />}
			</Group>
		</div>
		{item.image && (
			<Link href={item.href} className="shrink-0" aria-hidden tabIndex={-1}>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img src={item.image} alt="" width={44} height={66} className="rounded object-cover" style={{ width: 44, height: 66 }} loading="lazy" />
			</Link>
		)}
	</article>
)

export default ActivityItem
