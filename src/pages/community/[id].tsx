import MentionText from '@/components/community/MentionText'
import PollCard from '@/components/community/PollCard'
import Meta from '@/components/Seo'
import ContentMenu from '@/components/social/ContentMenu'
import { timeAgo } from '@/components/social/ActivityItem'
import { EmptyState } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { Comment, Discussion, addComment, blankComment, deleteDiscussion, discussionHref } from '@/features/community/firestore'
import { useComments, useDiscussion } from '@/features/community/hooks'
import { COMMENT_MAX } from '@/features/community/poll'
import { useIsModerator } from '@/features/moderation/useModerator'
import { slugify } from '@/features/movies/snapshot'
import { initialsOf } from '@/features/profile/types'
import { useSocial } from '@/features/social/SocialProvider'
import PageShell from '@/layout/PageShell'
import { Avatar, Badge, Button, Group, Menu, Paper, Skeleton, Stack, Text, Textarea, Title } from '@mantine/core'
import { FirebaseError } from 'firebase/app'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { BsChatSquareText, BsTrash3 } from 'react-icons/bs'

const Byline = ({ name, username, photo, date }: { name: string; username: string | null; photo: string; date: Date | null }) => (
	<Group spacing="sm" noWrap>
		<Avatar src={photo || undefined} radius="xl" size={36} imageProps={{ referrerPolicy: 'no-referrer' }}>
			{initialsOf(name)}
		</Avatar>
		<div>
			{username ? (
				<Link href={`/u/${username}`} className="no-underline">
					<Text size="sm" fw={600} className="hover:underline" color="var(--rr-text)">
						{name}
					</Text>
				</Link>
			) : (
				<Text size="sm" fw={600}>
					{name}
				</Text>
			)}
			{date && (
				<Text size="xs" color="dimmed">
					{timeAgo(date)}
				</Text>
			)}
		</div>
	</Group>
)

const CommentItem = ({ discussion, comment, isModerator }: { discussion: Discussion; comment: Comment; isModerator: boolean }) => {
	const { user } = useAuth()
	const canRemove = !!user && !comment.deleted && (user.uid === comment.authorUid || user.uid === discussion.authorUid || isModerator)
	const remove = async () => {
		try {
			await blankComment(discussion.id, comment.id)
		} catch {
			toast.error('Could not delete the comment. Try again.')
		}
	}
	return (
		<li id={`comment-${comment.id}`} className="py-4" style={{ borderBottom: '1px solid var(--rr-line)', scrollMarginTop: 96 }}>
			<Group position="apart" align="flex-start" noWrap>
				<Byline name={comment.authorName} username={comment.authorUsername} photo={comment.authorPhoto} date={comment.createdAt?.toDate() ?? null} />
				{!comment.deleted && (
					<ContentMenu
						label="Comment options"
						noun="comment"
						report={{
							targetType: 'comment',
							targetPath: `discussions/${discussion.id}/comments/${comment.id}`,
							targetOwnerUid: comment.authorUid,
							href: `${discussionHref(discussion.id)}#comment-${comment.id}`,
							excerpt: comment.body,
						}}
					>
						{canRemove && (
							<Menu.Item icon={<BsTrash3 size={13} />} color="red" onClick={remove}>
								Delete comment
							</Menu.Item>
						)}
					</ContentMenu>
				)}
			</Group>
			{comment.deleted ? (
				<Text size="sm" color="dimmed" fs="italic" mt="xs" ml={48}>
					This comment was deleted.
				</Text>
			) : (
				<MentionText text={comment.body} size="sm" mt="xs" ml={48} className="leading-6" />
			)}
		</li>
	)
}

const Composer = ({ discussion }: { discussion: Discussion }) => {
	const { user, profile, signIn } = useAuth()
	const [body, setBody] = useState('')
	const [saving, setSaving] = useState(false)
	if (!user)
		return (
			<Button variant="default" onClick={signIn}>
				Sign in to comment
			</Button>
		)
	const submit = async (event: React.FormEvent) => {
		event.preventDefault()
		if (!body.trim()) return
		setSaving(true)
		try {
			await addComment(discussion, user, profile, body)
			setBody('')
		} catch (err) {
			const denied = err instanceof FirebaseError && err.code === 'permission-denied'
			toast.error(denied ? 'You can’t comment on this discussion.' : 'Could not post your comment. Try again.')
		} finally {
			setSaving(false)
		}
	}
	return (
		<form onSubmit={submit} className="flex flex-col gap-2">
			<Textarea
				aria-label="Your comment"
				placeholder="Add to the conversation. Use @username to mention someone."
				autosize
				minRows={3}
				maxRows={10}
				maxLength={COMMENT_MAX}
				value={body}
				onChange={e => setBody(e.currentTarget.value)}
			/>
			<Group position="right">
				<Button type="submit" loading={saving} loaderPosition="center" disabled={!body.trim()}>
					Comment
				</Button>
			</Group>
		</form>
	)
}

export default function DiscussionPage() {
	const router = useRouter()
	const id = typeof router.query.id === 'string' ? router.query.id : undefined
	const state = useDiscussion(id)
	const { comments, loading } = useComments(id)
	const { user } = useAuth()
	const { blocked } = useSocial()
	const isModerator = useIsModerator()
	const [confirm, setConfirm] = useState(false)

	// Comment links carry #comment-{id}; comments arrive after the page, so scroll once they do.
	useEffect(() => {
		const hash = window.location.hash.slice(1)
		if (hash.startsWith('comment-') && comments.length) document.getElementById(hash)?.scrollIntoView({ block: 'center' })
	}, [comments.length])

	if (state.status === 'loading')
		return (
			<PageShell>
				<Skeleton height={40} width="70%" />
				<Skeleton height={120} mt="lg" />
			</PageShell>
		)

	if (state.status === 'missing' || (state.status === 'ready' && blocked.has(state.discussion.authorUid)))
		return (
			<PageShell>
				<Meta title="Discussion not found" />
				<EmptyState
					icon={<BsChatSquareText />}
					title="This discussion isn’t available"
					body="It may have been deleted."
					action={
						<Button component={Link} href="/community" variant="default">
							Back to the community
						</Button>
					}
				/>
			</PageShell>
		)

	const { discussion: d } = state
	const canDelete = !!user && (user.uid === d.authorUid || isModerator)
	const remove = async () => {
		if (!confirm) return setConfirm(true)
		try {
			await deleteDiscussion(d.id)
			toast.success('Discussion deleted')
			router.push('/community')
		} catch (err) {
			console.error(err)
			toast.error('Could not delete the discussion. Try again.')
		}
	}

	return (
		<PageShell>
			<Meta title={d.title} />
			<article className="max-w-3xl">
				<Button component={Link} href="/community" variant="subtle" color="gray" size="xs" ml={-10} mb="sm">
					← Community
				</Button>
				{d.movieId && d.movieTitle && (
					<Link href={`/movie/${slugify(d.movieTitle)}?id=${d.movieId}`} className="no-underline">
						<Badge variant="outline" color="gray" radius="sm" mb="sm" className="cursor-pointer">
							{d.movieTitle}
						</Badge>
					</Link>
				)}
				<Group position="apart" align="flex-start" noWrap>
					<Title order={1} className="break-words" style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', lineHeight: 1.05 }}>
						{d.title}
					</Title>
					<ContentMenu
						label="Discussion options"
						noun="discussion"
						report={{
							targetType: 'discussion',
							targetPath: `discussions/${d.id}`,
							targetOwnerUid: d.authorUid,
							href: discussionHref(d.id),
							excerpt: `${d.title}: ${d.body}`,
						}}
					>
						{canDelete && (
							<Menu.Item icon={<BsTrash3 size={13} />} color="red" onClick={remove} closeMenuOnClick={!!confirm}>
								{confirm ? 'Delete for good' : 'Delete discussion'}
							</Menu.Item>
						)}
					</ContentMenu>
				</Group>
				<div className="mt-4">
					<Byline name={d.authorName} username={d.authorUsername} photo={d.authorPhoto} date={d.createdAt?.toDate() ?? null} />
				</div>
				<MentionText text={d.body} mt="lg" className="leading-7" />

				{d.poll && (
					<div className="mt-6">
						<PollCard discussion={d} />
					</div>
				)}

				<section aria-labelledby="comments" className="mt-12">
					<Title order={2} id="comments" size="h3" mb="sm">
						{d.commentCount} {d.commentCount === 1 ? 'comment' : 'comments'}
					</Title>
					{loading ? (
						<Skeleton height={60} />
					) : (
						<ul className="m-0 p-0 list-none mb-6">
							{comments.map(c => (
								<CommentItem key={c.id} discussion={d} comment={c} isModerator={isModerator} />
							))}
						</ul>
					)}
					<Paper p="md" radius="md" sx={{ background: 'var(--rr-surface)' }}>
						<Composer discussion={d} />
					</Paper>
				</section>
			</article>
		</PageShell>
	)
}
