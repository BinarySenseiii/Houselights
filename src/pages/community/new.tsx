import Meta from '@/components/Seo'
import { SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { createDiscussion, discussionHref } from '@/features/community/firestore'
import { BODY_MAX, OPTION_MAX, POLL_MAX, POLL_MIN, TITLE_MAX, bodyError, cleanPollOptions, titleError } from '@/features/community/poll'
import { isImdbId } from '@/features/movies/snapshot'
import PageShell from '@/layout/PageShell'
import { ActionIcon, Badge, Button, Group, Paper, Stack, Switch, Text, TextInput, Textarea } from '@mantine/core'
import { useRouter } from 'next/router'
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { BsPlusLg, BsXLg } from 'react-icons/bs'

export default function NewDiscussionPage() {
	const router = useRouter()
	const { user, profile, loading } = useAuth()
	const movieId = typeof router.query.movie === 'string' && isImdbId(router.query.movie) ? router.query.movie : null
	const movieTitle = typeof router.query.title === 'string' ? router.query.title.slice(0, 300) : null
	const movie = movieId && movieTitle ? { movieId, title: movieTitle } : null

	const [title, setTitle] = useState('')
	const [body, setBody] = useState('')
	const [withPoll, setWithPoll] = useState(false)
	const [options, setOptions] = useState(['', ''])
	const [errors, setErrors] = useState<{ title?: string; body?: string; poll?: string }>({})
	const [saving, setSaving] = useState(false)

	if (!loading && !user) {
		return (
			<PageShell>
				<Meta title="Start a discussion" />
				<SignInPrompt title="Start a discussion" body="Sign in to post in the community." />
			</PageShell>
		)
	}

	const submit = async (event: React.FormEvent) => {
		event.preventDefault()
		if (!user) return
		const poll = withPoll ? cleanPollOptions(options) : null
		const next = { title: titleError(title), body: bodyError(body), poll: poll?.error ?? undefined }
		setErrors(next)
		if (next.title || next.body || next.poll) return
		setSaving(true)
		try {
			const id = await createDiscussion(user, profile, { title, body, movie, poll: poll?.options ?? null })
			toast.success('Discussion posted')
			router.push(discussionHref(id))
		} catch (err) {
			console.error(err)
			toast.error('Could not post the discussion. Try again.')
			setSaving(false)
		}
	}

	return (
		<PageShell title="Start a discussion" description="Use @username to bring someone in; they’ll get a notification.">
			<Meta title="Start a discussion" />
			<Paper component="form" onSubmit={submit} p={{ base: 'md', sm: 'xl' }} radius="md" maw={760} sx={{ background: 'var(--rr-surface)' }}>
				<Stack spacing="lg">
					{movie && (
						<Group spacing="xs">
							<Text size="sm" color="dimmed">
								About
							</Text>
							<Badge variant="outline" color="gray" radius="sm">
								{movie.title}
							</Badge>
						</Group>
					)}
					<TextInput
						label="Title"
						placeholder={movie ? `What did you make of ${movie.title}?` : 'Best film you saw this year?'}
						maxLength={TITLE_MAX}
						value={title}
						onChange={e => {
							setTitle(e.currentTarget.value)
							setErrors(x => ({ ...x, title: undefined }))
						}}
						error={errors.title}
						data-autofocus
					/>
					<Textarea
						label="Post"
						autosize
						minRows={5}
						maxRows={16}
						maxLength={BODY_MAX}
						value={body}
						onChange={e => {
							setBody(e.currentTarget.value)
							setErrors(x => ({ ...x, body: undefined }))
						}}
						error={errors.body}
					/>
					<Switch label="Add a poll" checked={withPoll} onChange={e => setWithPoll(e.currentTarget.checked)} />
					{withPoll && (
						<Stack spacing="xs">
							{options.map((option, i) => (
								<Group key={i} spacing="xs" noWrap>
									<TextInput
										className="flex-1"
										aria-label={`Option ${i + 1}`}
										placeholder={`Option ${i + 1}`}
										// A newly added option (past the first two) takes focus so you can type straight away.
										autoFocus={i >= POLL_MIN && i === options.length - 1}
										maxLength={OPTION_MAX}
										value={option}
										onChange={e => {
											const value = e.currentTarget.value
											setOptions(o => o.map((x, j) => (j === i ? value : x)))
											setErrors(x => ({ ...x, poll: undefined }))
										}}
									/>
									{options.length > POLL_MIN && (
										<ActionIcon
											variant="default"
											size={36}
											aria-label={`Remove option ${i + 1}`}
											onClick={() => setOptions(o => o.filter((_, j) => j !== i))}
										>
											<BsXLg size={12} />
										</ActionIcon>
									)}
								</Group>
							))}
							{options.length < POLL_MAX && (
								<Button
									variant="subtle"
									color="gray"
									size="xs"
									leftIcon={<BsPlusLg size={11} />}
									onClick={() => setOptions(o => [...o, ''])}
									className="self-start"
								>
									Add an option
								</Button>
							)}
							{errors.poll && (
								<Text size="xs" color="red">
									{errors.poll}
								</Text>
							)}
						</Stack>
					)}
					<Group position="right">
						<Button variant="default" onClick={() => router.back()}>
							Cancel
						</Button>
						<Button type="submit" loading={saving} loaderPosition="center">
							Post discussion
						</Button>
					</Group>
				</Stack>
			</Paper>
		</PageShell>
	)
}
