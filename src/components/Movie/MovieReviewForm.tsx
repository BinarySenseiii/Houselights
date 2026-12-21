import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { REVIEW_MAX, Review, deleteReview, saveReview, validateRating, validateReview } from '@/features/reviews/firestore'
import { useMovieReviews } from '@/features/reviews/useMovieReviews'
import { slugify } from '@/features/movies/snapshot'
import { publishActivity } from '@/features/social/firestore'
import { ratingToStars, starsToRating } from '@/features/reviews/validation'
import { Avatar, Button, Checkbox, Group, Paper, Rating, Stack, Text, Textarea, Title } from '@mantine/core'
import React, { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'

interface MovieReviewFormProps {
	movieId: string
	title: string
	poster?: string
}

const MovieReviewForm = ({ movieId, title, poster = '' }: MovieReviewFormProps) => {
	const { user, profile, signIn } = useAuth()
	const { reviews } = useMovieReviews(movieId)
	const mine: Review | undefined = user ? reviews.find(r => r.uid === user.uid) : undefined

	const [body, setBody] = useState('')
	const [rating, setRating] = useState<number | null>(null)
	const [hasSpoilers, setHasSpoilers] = useState(false)
	const [errors, setErrors] = useState<{ body?: string | null; rating?: string | null }>({})
	const [saving, setSaving] = useState(false)
	const [confirmDelete, setConfirmDelete] = useState(false)

	useEffect(() => {
		setBody(mine?.body ?? '')
		setRating(mine?.rating ?? null)
		setHasSpoilers(mine?.hasSpoilers ?? false)
	}, [mine?.body, mine?.rating, mine?.hasSpoilers])

	if (!user) {
		return (
			<Paper p="lg" radius="md" bg="dark.6" my={{ base: 'sm', md: 'xl' }}>
				<Group position="apart">
					<Stack spacing={2}>
						<Title order={4}>Rate and review</Title>
						<Text size="sm" color="dimmed">
							Sign in to rate this movie and write a review under your name.
						</Text>
					</Stack>
					<Button onClick={signIn}>Sign in to review</Button>
				</Group>
			</Paper>
		)
	}

	const onSubmit = async (event: React.FormEvent) => {
		event.preventDefault()
		const next = { body: validateReview(body), rating: validateRating(rating) }
		setErrors(next)
		if (next.body || next.rating || !rating) return
		setSaving(true)
		try {
			await saveReview(user, profile, { movieId, title }, { body, rating, hasSpoilers }, mine)
			toast.success(mine ? 'Review updated' : 'Review posted')
			if (!mine)
				publishActivity(user, profile, {
					type: 'review',
					subject: title,
					image: poster,
					rating,
					href: `/movie/${slugify(title)}?id=${movieId}#review-${user.uid}`,
				})
		} catch (err) {
			console.error(err)
			toast.error('Could not save your review. Try again.')
		} finally {
			setSaving(false)
		}
	}

	const onDelete = async () => {
		if (!confirmDelete) {
			setConfirmDelete(true)
			return
		}
		setSaving(true)
		try {
			await deleteReview(movieId, user.uid)
			toast.success('Review deleted')
		} catch (err) {
			console.error(err)
			toast.error('Could not delete your review. Try again.')
		} finally {
			setSaving(false)
			setConfirmDelete(false)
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
						<Title order={4}>{mine ? 'Your review' : 'Rate and review'}</Title>
						<Text size="xs" color="dimmed">
							Posting as {name}
						</Text>
					</Stack>
				</Group>

				<Stack spacing={4}>
					<Group spacing="sm">
						<Rating
							value={rating ? ratingToStars(rating) : 0}
							onChange={stars => {
								setRating(starsToRating(stars))
								setErrors(e => ({ ...e, rating: null }))
							}}
							fractions={2}
							size="lg"
							color="yellow"
							aria-label="Your rating out of 10"
						/>
						<Text fw={600} color={rating ? 'var(--rr-amber)' : 'dimmed'}>
							{rating ? `${rating} / 10` : 'Your rating'}
						</Text>
					</Group>
					{errors.rating && (
						<Text size="xs" color="red">
							{errors.rating}
						</Text>
					)}
				</Stack>

				<Textarea
					aria-label="Your review"
					placeholder="What worked, what didn’t, who should watch it?"
					autosize
					minRows={3}
					maxRows={10}
					maxLength={REVIEW_MAX}
					value={body}
					onChange={e => setBody(e.currentTarget.value)}
					error={errors.body}
				/>
				<Group position="apart">
					<Checkbox
						label="Contains spoilers"
						checked={hasSpoilers}
						onChange={e => setHasSpoilers(e.currentTarget.checked)}
					/>
					<Group spacing="xs">
						{mine && (
							<Button
								variant="subtle"
								color={confirmDelete ? 'red' : 'gray'}
								onClick={onDelete}
								onBlur={() => setConfirmDelete(false)}
								disabled={saving}
							>
								{confirmDelete ? 'Delete review and replies' : 'Delete'}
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
