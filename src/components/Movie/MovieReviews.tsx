import { getReviewImage } from '@/api/config'
import { useReviews } from '@/api/hooks'
import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { useMovieReviews } from '@/features/reviews/useMovieReviews'
import { queryArgs } from '@/types/movie-types'
import { convertToReadableDate } from '@/utils'
import { Anchor, Avatar, Badge, Box, Group, ScrollArea, Spoiler, Stack, Text, Title, UnstyledButton } from '@mantine/core'
import Link from 'next/link'
import React, { useState } from 'react'
import { BiLinkExternal } from 'react-icons/bi'

interface ReviewItemProps {
	name: string
	avatar: string
	date: string | number | null
	content: string
	source: 'community' | 'tmdb'
	username?: string | null
	isMine?: boolean
	hasSpoilers?: boolean
}

const SpoilerShield = ({ children }: { children: React.ReactNode }) => {
	const [revealed, setRevealed] = useState(false)
	if (revealed) return <>{children}</>
	return (
		<UnstyledButton
			onClick={() => setRevealed(true)}
			className="relative block w-full text-left rounded-md overflow-hidden mt-2"
			aria-label="This review contains spoilers. Show it"
		>
			<div style={{ filter: 'blur(6px)', userSelect: 'none' }} aria-hidden>
				{children}
			</div>
			<Text size="sm" fw={600} className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(21,22,26,0.55)' }}>
				Contains spoilers. Show review
			</Text>
		</UnstyledButton>
	)
}

const ReviewItem = ({ name, avatar, date, content, source, username, isMine, hasSpoilers }: ReviewItemProps) => {
	const body = (
		<Spoiler maxHeight={96} showLabel="Show more" hideLabel="Show less" classNames={{ control: 'text-sm mt-2' }}>
			<Text mt="xs" className="text-sm leading-6 md:text-[15px] whitespace-pre-line">
				{content}
			</Text>
		</Spoiler>
	)
	return (
		<Box py="md" sx={{ borderBottom: '1px solid var(--rr-line)' }}>
			<Group spacing="sm" noWrap>
				<Avatar src={avatar || undefined} radius="xl" size={40} imageProps={{ referrerPolicy: 'no-referrer' }}>
					{initialsOf(name)}
				</Avatar>
				<Stack spacing={0} className="min-w-0">
					<Group spacing={8}>
						{username ? (
							<Link href={`/u/${username}`} className="no-underline">
								<Text fw={600} lineClamp={1} className="hover:underline">
									{name}
								</Text>
							</Link>
						) : (
							<Text fw={600} lineClamp={1}>
								{name}
							</Text>
						)}
						{isMine && (
							<Badge size="xs" variant="outline" color="gray">
								You
							</Badge>
						)}
						{source === 'tmdb' && (
							<Badge size="xs" variant="outline" color="gray">
								TMDB
							</Badge>
						)}
					</Group>
					{date && (
						<Text fz="xs" color="dimmed">
							{convertToReadableDate(date as string)}
						</Text>
					)}
				</Stack>
			</Group>
			{hasSpoilers ? <SpoilerShield>{body}</SpoilerShield> : body}
		</Box>
	)
}

const MovieReviews = ({ queryArgs, imdbCode }: { queryArgs: queryArgs; imdbCode: string }) => {
	const tmdb = useReviews(queryArgs)
	const { reviews } = useMovieReviews(imdbCode)
	const { user } = useAuth()
	const total = reviews.length + (tmdb.data?.length ?? 0)

	return (
		<Stack mb="xl" spacing={0}>
			<Group spacing="xs" align="baseline" mb="xs">
				<Title order={3}>Reviews</Title>
				{total > 0 && <Text color="dimmed">{total}</Text>}
			</Group>

			{total > 0 ? (
				<ScrollArea.Autosize mah={560} offsetScrollbars>
					{reviews.map(review => (
						<ReviewItem
							key={review.id}
							name={review.displayName}
							username={review.username}
							avatar={review.photoURL}
							date={review.createdAt ? review.createdAt.toDate().toISOString() : null}
							content={review.body}
							source="community"
							isMine={review.uid === user?.uid}
							hasSpoilers={review.hasSpoilers}
						/>
					))}
					{tmdb.data?.map(review => (
						<ReviewItem
							key={review.id}
							name={review.author}
							avatar={getReviewImage(review.author_details.avatar_path)}
							date={review.created_at}
							content={review.content}
							source="tmdb"
						/>
					))}
				</ScrollArea.Autosize>
			) : (
				<Stack spacing="xs">
					<Text color="dimmed">No reviews for this movie yet.</Text>
					<Anchor href={`https://www.imdb.com/title/${imdbCode}/reviews`} target="_blank" rel="noreferrer">
						<Group spacing={4}>
							<BiLinkExternal />
							<span>Read reviews on IMDb</span>
						</Group>
					</Anchor>
				</Stack>
			)}
		</Stack>
	)
}

export default MovieReviews
