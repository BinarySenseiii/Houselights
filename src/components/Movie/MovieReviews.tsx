import { getReviewImage } from '@/api/config'
import { useReviews } from '@/api/hooks'
import { RatingBadge } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { ReactionKind, Review, deleteReview, reviewHref, toggleReaction } from '@/features/reviews/firestore'
import ContentMenu from '@/components/social/ContentMenu'
import { useIsModerator } from '@/features/moderation/useModerator'
import { useSocial } from '@/features/social/SocialProvider'
import { REVIEW_SORTS, ReviewSort, sortReviews } from '@/features/reviews/sort'
import { useMovieReviews, useMyReaction } from '@/features/reviews/useMovieReviews'
import { queryArgs } from '@/types/movie-types'
import { convertToReadableDate } from '@/utils'
import { Anchor, Avatar, Badge, Box, Group, Menu, Select, Spoiler, Stack, Text, Title, Tooltip, UnstyledButton } from '@mantine/core'
import Link from 'next/link'
import React, { ReactNode, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { BiLinkExternal } from 'react-icons/bi'
import { BsChatLeft, BsHandThumbsUp, BsHandThumbsUpFill, BsHeart, BsHeartFill, BsTrash3 } from 'react-icons/bs'
import { tmdbReviewText } from '@/features/reviews/tmdbText'
import ReviewReplies from './ReviewReplies'

const SpoilerShield = ({ children }: { children: ReactNode }) => {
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

interface ReviewHeaderProps {
	name: string
	avatar: string
	date: string | null
	username?: string | null
	badge?: ReactNode
	rating?: number | null
	menu?: ReactNode
}

const ReviewHeader = ({ name, avatar, date, username, badge, rating, menu }: ReviewHeaderProps) => (
	<Group spacing="sm" noWrap position="apart" align="flex-start">
		<Group spacing="sm" noWrap className="min-w-0">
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
					{badge}
				</Group>
				{date && (
					<Text fz="xs" color="dimmed">
						{convertToReadableDate(date)}
					</Text>
				)}
			</Stack>
		</Group>
		<Group spacing={6} noWrap>
			{rating ? <RatingBadge value={rating} size="md" /> : null}
			{menu}
		</Group>
	</Group>
)

const ReviewBody = ({ content, hasSpoilers }: { content: string; hasSpoilers?: boolean }) => {
	const body = (
		<Spoiler maxHeight={96} showLabel="Show more" hideLabel="Show less" classNames={{ control: 'text-sm mt-2' }}>
			<Text mt="xs" className="text-sm leading-6 md:text-[15px] whitespace-pre-line break-words">
				{content}
			</Text>
		</Spoiler>
	)
	return hasSpoilers ? <SpoilerShield>{body}</SpoilerShield> : body
}

interface ActionProps {
	label: string
	active?: boolean
	icon: ReactNode
	count?: number
	onClick?: () => void
	disabled?: boolean
	hint?: string
}

const Action = ({ label, active, icon, count, onClick, disabled, hint }: ActionProps) => {
	const button = (
		<UnstyledButton
			onClick={onClick}
			disabled={disabled}
			aria-pressed={active}
			aria-label={label}
			className="flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-[var(--rr-raised)] disabled:hover:bg-transparent"
			style={{ color: active ? 'var(--rr-text)' : 'var(--rr-muted)', cursor: disabled ? 'default' : 'pointer' }}
		>
			{icon}
			<Text size="xs" fw={600} component="span">
				{count !== undefined ? count : null}
			</Text>
		</UnstyledButton>
	)
	return hint ? <Tooltip label={hint}>{button}</Tooltip> : button
}

const CommunityReview = ({ review, highlighted }: { review: Review; highlighted: boolean }) => {
	const { user, profile, signIn } = useAuth()
	const reaction = useMyReaction(review.id)
	const [busy, setBusy] = useState<ReactionKind | null>(null)
	const [showReplies, setShowReplies] = useState(false)
	const [composing, setComposing] = useState(false)
	const isMine = review.uid === user?.uid
	const isModerator = useIsModerator()
	const moderate = async () => {
		try {
			await deleteReview(review.movieId, review.uid)
			toast.success('Review removed')
		} catch (err) {
			console.error(err)
			toast.error('Could not remove the review.')
		}
	}

	const react = async (kind: ReactionKind) => {
		if (!user) return signIn()
		setBusy(kind)
		try {
			await toggleReaction(review, user, profile, kind, reaction)
		} catch (err) {
			console.error(err)
			toast.error('That didn’t save. Try again.')
		} finally {
			setBusy(null)
		}
	}

	const ownHint = isMine ? 'You can’t react to your own review' : undefined

	return (
		<Box
			id={`review-${review.uid}`}
			py="md"
			px={highlighted ? 'sm' : 0}
			sx={{
				borderBottom: '1px solid var(--rr-line)',
				background: highlighted ? 'var(--rr-raised)' : undefined,
				borderRadius: highlighted ? 8 : undefined,
				scrollMarginTop: 96,
			}}
		>
			<ReviewHeader
				name={review.displayName}
				username={review.username}
				avatar={review.photoURL}
				date={review.createdAt ? review.createdAt.toDate().toISOString() : null}
				rating={review.rating}
				badge={
					isMine ? (
						<Badge size="xs" variant="outline" color="gray">
							You
						</Badge>
					) : undefined
				}
				menu={
					<ContentMenu
						label="Review options"
						noun="review"
						report={{
							targetType: 'review',
							targetPath: `reviews/${review.id}`,
							targetOwnerUid: review.uid,
							href: reviewHref(review),
							excerpt: review.body,
						}}
					>
						{isModerator && !isMine && (
							<Menu.Item icon={<BsTrash3 size={13} />} color="red" onClick={moderate}>
								Remove review (moderator)
							</Menu.Item>
						)}
					</ContentMenu>
				}
			/>
			<ReviewBody content={review.body} hasSpoilers={review.hasSpoilers} />
			<Group spacing={4} mt="xs" ml={-8}>
				<Action
					label={reaction?.like ? 'Unlike this review' : 'Like this review'}
					active={!!reaction?.like}
					icon={reaction?.like ? <BsHeartFill size={14} color="var(--rr-red)" /> : <BsHeart size={14} />}
					count={review.likeCount}
					onClick={() => react('like')}
					disabled={isMine || busy === 'like'}
					hint={ownHint}
				/>
				<Action
					label={reaction?.helpful ? 'Remove helpful vote' : 'Mark as helpful'}
					active={!!reaction?.helpful}
					icon={
						<>
							{reaction?.helpful ? <BsHandThumbsUpFill size={14} /> : <BsHandThumbsUp size={14} />}
							<Text size="xs" component="span">
								Helpful
							</Text>
						</>
					}
					count={review.helpfulCount}
					onClick={() => react('helpful')}
					disabled={isMine || busy === 'helpful'}
					hint={ownHint}
				/>
				<Action
					label={showReplies ? 'Hide replies' : review.replyCount ? `Show ${review.replyCount} replies` : 'Reply'}
					icon={
						<>
							<BsChatLeft size={13} />
							<Text size="xs" component="span">
								{review.replyCount ? (showReplies ? 'Hide replies' : `${review.replyCount} ${review.replyCount === 1 ? 'reply' : 'replies'}`) : 'Reply'}
							</Text>
						</>
					}
					onClick={() => {
						if (!review.replyCount && !user) return signIn()
						if (!review.replyCount) {
							setShowReplies(true)
							setComposing(true)
							return
						}
						setShowReplies(s => !s)
					}}
				/>
				{showReplies && review.replyCount > 0 && user && !composing && (
					<Action
						label="Reply to this review"
						icon={
							<Text size="xs" component="span">
								Write a reply
							</Text>
						}
						onClick={() => setComposing(true)}
					/>
				)}
			</Group>
			{showReplies && <ReviewReplies review={review} composing={composing} onCloseComposer={() => setComposing(false)} />}
		</Box>
	)
}

const MovieReviews = ({ queryArgs, imdbCode }: { queryArgs: queryArgs; imdbCode: string }) => {
	const tmdb = useReviews(queryArgs)
	const { reviews } = useMovieReviews(imdbCode)
	const [sort, setSort] = useState<ReviewSort>('newest')
	const [highlight, setHighlight] = useState<string | null>(null)
	const { blocked } = useSocial()
	const sorted = useMemo(() => sortReviews(reviews.filter(r => !blocked.has(r.uid)), sort), [reviews, sort, blocked])
	const total = sorted.length + (tmdb.data?.length ?? 0)

	// A notification links to #review-{uid}; reviews arrive after the page, so scroll once they do.
	useEffect(() => {
		const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : ''
		if (!hash.startsWith('review-') || !reviews.length) return
		const el = document.getElementById(hash)
		if (!el) return
		setHighlight(hash.replace('review-', ''))
		el.scrollIntoView({ behavior: 'smooth', block: 'start' })
		const timer = setTimeout(() => setHighlight(null), 4000)
		return () => clearTimeout(timer)
	}, [reviews.length])

	return (
		<Stack mb="xl" spacing={0} id="reviews">
			<Group position="apart" mb="xs" align="flex-end">
				<Group spacing="xs" align="baseline">
					<Title order={3}>Reviews</Title>
					{total > 0 && <Text color="dimmed">{total}</Text>}
				</Group>
				{sorted.length > 1 && (
					<Select
						aria-label="Sort reviews"
						size="xs"
						w={170}
						value={sort}
						onChange={value => value && setSort(value as ReviewSort)}
						data={REVIEW_SORTS.map(s => ({ value: s.value, label: s.label }))}
					/>
				)}
			</Group>

			{total > 0 ? (
				<>
					{sorted.map(review => (
						<CommunityReview key={review.id} review={review} highlighted={highlight === review.uid} />
					))}
					{!!tmdb.data?.length && (
						<>
							<Text size="sm" fw={600} color="dimmed" mt="lg">
								From TMDB
							</Text>
							{tmdb.data.map(review => (
								<Box key={review.id} py="md" sx={{ borderBottom: '1px solid var(--rr-line)' }}>
									<ReviewHeader
										name={review.author}
										avatar={getReviewImage(review.author_details.avatar_path)}
										date={review.created_at}
										rating={review.author_details.rating ?? null}
									/>
									<ReviewBody content={tmdbReviewText(review.content)} />
								</Box>
							))}
						</>
					)}
				</>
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
