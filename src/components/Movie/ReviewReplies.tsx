import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { REPLY_MAX, Reply, Review, deleteReply, postReply, validateReply } from '@/features/reviews/firestore'
import { buildThreads } from '@/features/reviews/sort'
import { useReplies } from '@/features/reviews/useMovieReviews'
import { convertToReadableDate } from '@/utils'
import { Avatar, Button, Group, Loader, Stack, Text, Textarea, UnstyledButton } from '@mantine/core'
import Link from 'next/link'
import React, { useState } from 'react'
import toast from 'react-hot-toast'

const Composer = ({
	review,
	parent,
	onDone,
	autoFocus,
}: {
	review: Review
	parent: Reply | null
	onDone?: () => void
	autoFocus?: boolean
}) => {
	const { user, profile } = useAuth()
	const [body, setBody] = useState(parent ? `@${parent.username || parent.displayName} ` : '')
	const [error, setError] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	if (!user) return null

	const submit = async (event: React.FormEvent) => {
		event.preventDefault()
		const problem = validateReply(body)
		setError(problem)
		if (problem) return
		setSaving(true)
		try {
			await postReply(review, user, profile, body, parent)
			setBody('')
			onDone?.()
		} catch (err) {
			console.error(err)
			toast.error('Could not post your reply. Try again.')
		} finally {
			setSaving(false)
		}
	}

	return (
		<form onSubmit={submit} className="flex flex-col gap-2 mt-2">
			<Textarea
				aria-label={parent ? `Reply to ${parent.displayName}` : 'Reply to this review'}
				placeholder="Write a reply"
				autosize
				minRows={1}
				maxRows={6}
				maxLength={REPLY_MAX}
				value={body}
				onChange={e => setBody(e.currentTarget.value)}
				error={error}
				autoFocus={autoFocus}
			/>
			<Group spacing="xs" position="right">
				{onDone && (
					<Button size="xs" variant="subtle" color="gray" onClick={onDone}>
						Cancel
					</Button>
				)}
				<Button size="xs" type="submit" loading={saving} loaderPosition="center">
					Reply
				</Button>
			</Group>
		</form>
	)
}

const ReplyItem = ({
	review,
	reply,
	hasChildren,
	indent,
	blankedParent,
}: {
	review: Review
	reply: Reply
	hasChildren: boolean
	indent: boolean
	/** A deleted parent that this reply is the last answer to: it goes too once this one is deleted. */
	blankedParent?: Reply
}) => {
	const { user } = useAuth()
	const [replying, setReplying] = useState(false)
	const [busy, setBusy] = useState(false)
	// A blanked reply can still be removed for good once nothing answers it.
	const canDelete = !!user && (!reply.deleted || !hasChildren) && (user.uid === reply.uid || user.uid === review.uid)

	const remove = async () => {
		setBusy(true)
		try {
			await deleteReply(review, reply, hasChildren && !reply.deleted)
			if (blankedParent) await deleteReply(review, blankedParent, false).catch(() => undefined)
		} catch (err) {
			console.error(err)
			toast.error('Could not delete the reply. Try again.')
		} finally {
			setBusy(false)
		}
	}

	return (
		<div className={indent ? 'pl-10' : ''}>
			<Group spacing="sm" noWrap align="flex-start" py={8}>
				<Avatar src={reply.photoURL || undefined} radius="xl" size={28} imageProps={{ referrerPolicy: 'no-referrer' }}>
					{initialsOf(reply.displayName)}
				</Avatar>
				<Stack spacing={2} className="min-w-0 flex-1">
					<Group spacing={8}>
						{reply.username ? (
							<Link href={`/u/${reply.username}`} className="no-underline">
								<Text size="sm" fw={600} className="hover:underline">
									{reply.displayName}
								</Text>
							</Link>
						) : (
							<Text size="sm" fw={600}>
								{reply.displayName}
							</Text>
						)}
						{reply.uid === review.uid && (
							<Text size="xs" color="dimmed">
								Reviewer
							</Text>
						)}
						{reply.createdAt && (
							<Text size="xs" color="dimmed">
								{convertToReadableDate(reply.createdAt.toDate().toISOString())}
							</Text>
						)}
					</Group>
					{reply.deleted ? (
						<Text size="sm" color="dimmed" fs="italic">
							This reply was deleted.
						</Text>
					) : (
						<Text size="sm" className="whitespace-pre-line break-words">
							{reply.body}
						</Text>
					)}
					<Group spacing="md">
						{user && !reply.deleted && (
							<UnstyledButton onClick={() => setReplying(r => !r)}>
								<Text size="xs" color="dimmed" fw={600}>
									Reply
								</Text>
							</UnstyledButton>
						)}
						{canDelete && (
							<UnstyledButton onClick={remove} disabled={busy}>
								<Text size="xs" color="dimmed" fw={600}>
									Delete
								</Text>
							</UnstyledButton>
						)}
					</Group>
					{replying && <Composer review={review} parent={reply} onDone={() => setReplying(false)} autoFocus />}
				</Stack>
			</Group>
		</div>
	)
}

/** Replies under one review, two levels deep, with a composer for the review itself. */
const ReviewReplies = ({ review, composing, onCloseComposer }: { review: Review; composing: boolean; onCloseComposer: () => void }) => {
	const { replies, loading } = useReplies(review.id, true)
	const threads = buildThreads(replies)

	return (
		<div className="mt-2 pl-3" style={{ borderLeft: '2px solid var(--rr-line)' }}>
			{loading && <Loader size="xs" color="gray" aria-label="Loading replies" my="xs" />}
			{threads.map(thread => (
				<React.Fragment key={thread.reply.id}>
					<ReplyItem
						review={review}
						reply={thread.reply}
						hasChildren={replies.some(r => r.parentId === thread.reply.id)}
						indent={false}
					/>
					{thread.children.map(child => {
						const parent = replies.find(r => r.id === child.parentId)
						const lastAnswer = !!parent?.deleted && replies.filter(r => r.parentId === parent.id).length === 1
						return (
							<ReplyItem
								key={child.id}
								review={review}
								reply={child}
								hasChildren={replies.some(r => r.parentId === child.id)}
								indent
								blankedParent={lastAnswer ? parent : undefined}
							/>
						)
					})}
				</React.Fragment>
			))}
			{composing && <Composer review={review} parent={null} onDone={onCloseComposer} autoFocus />}
		</div>
	)
}

export default ReviewReplies
