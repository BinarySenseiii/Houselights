import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { REVIEW_MAX, Review, deleteReview, saveReview, validateReview } from '@/features/reviews/firestore'
import { useMovieReviews } from '@/features/reviews/useMovieReviews'
import { Avatar, Button, Checkbox, Group, Paper, Stack, Text, Textarea, Title } from '@mantine/core'
import React, { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'

const MovieReviewForm = ({ movieId }: { movieId: string }) => {
	const { user, profile, signIn } = useAuth()
	const { reviews } = useMovieReviews(movieId)
	const mine: Review | undefined = user ? reviews.find(r => r.uid === user.uid) : undefined

	const [body, setBody] = useState('')
	const [hasSpoilers, setHasSpoilers] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)

	useEffect(() => {
		setBody(mine?.body ?? '')
		setHasSpoilers(mine?.hasSpoilers ?? false)
	}, [mine?.body, mine?.hasSpoilers])

	if (!user) {
		return (
			<Paper p="lg" radius="md" bg="dark.6" my={{ base: 'sm', md: 'xl' }}>
				<Group position="apart">
					<Stack spacing={2}>
						<Title order={4}>Share your review</Title>
						<Text size="sm" color="dimmed">
							Sign in to write a review. It appears here under your name.
						</Text>
					</Stack>
					<Button onClick={signIn}>Sign in to review</Button>
				</Group>
			</Paper>
		)
	}

	const onSubmit = async (event: React.FormEvent) => {
		event.preventDefault()
		const problem = validateReview(body)
		setError(problem)
		if (problem) return
		setSaving(true)
		try {
			await saveReview(user, profile, movieId, { body, hasSpoilers }, mine)
			toast.success(mine ? 'Review updated' : 'Review posted')
		} catch (err) {
			console.error(err)
			toast.error('Could not save your review. Try again.')
		} finally {
			setSaving(false)
		}
	}

	const onDelete = async () => {
		setSaving(true)
		try {
			await deleteReview(movieId, user.uid)
			toast.success('Review deleted')
		} catch {
			toast.error('Could not delete your review. Try again.')
		} finally {
			setSaving(false)
		}
	}

	const name = profile?.displayName || user.displayName || 'You'

	return (
		<Paper component="form" onSubmit={onSubmit} p="lg" radius="md" bg="dark.6" my={{ base: 'sm', md: 'xl' }}>
			<Stack spacing="md">
				<Group spacing="sm">
					<Avatar src={profile?.photoURL || user.photoURL} radius="xl" size={36} imageProps={{ referrerPolicy: 'no-referrer' }}>
						{initialsOf(name)}
					</Avatar>
					<Stack spacing={0}>
						<Title order={4}>{mine ? 'Your review' : 'Share your review'}</Title>
						<Text size="xs" color="dimmed">
							Posting as {name}
						</Text>
					</Stack>
				</Group>
				<Textarea
					aria-label="Your review"
					placeholder="What worked, what didn’t, who should watch it?"
					autosize
					minRows={3}
					maxRows={10}
					maxLength={REVIEW_MAX}
					value={body}
					onChange={e => setBody(e.currentTarget.value)}
					error={error}
				/>
				<Group position="apart">
					<Checkbox
						label="Contains spoilers"
						checked={hasSpoilers}
						onChange={e => setHasSpoilers(e.currentTarget.checked)}
					/>
					<Group spacing="xs">
						{mine && (
							<Button variant="subtle" color="gray" onClick={onDelete} disabled={saving}>
								Delete
							</Button>
						)}
						<Button type="submit" loading={saving} loaderPosition="center">
							{mine ? 'Update review' : 'Post review'}
						</Button>
					</Group>
				</Group>
			</Stack>
		</Paper>
	)
}

export default MovieReviewForm
