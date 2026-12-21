export const REVIEW_MIN = 10
export const REVIEW_MAX = 4000
export const REPLY_MAX = 1000

export const validateReview = (body: string): string | null => {
	const length = body.trim().length
	if (length < REVIEW_MIN) return `Write at least ${REVIEW_MIN} characters.`
	if (length > REVIEW_MAX) return `Keep it under ${REVIEW_MAX} characters.`
	return null
}

export const validateRating = (rating: number | null): string | null =>
	rating && Number.isInteger(rating) && rating >= 1 && rating <= 10 ? null : 'Choose a rating from 1 to 10.'

export const validateReply = (body: string): string | null => {
	const length = body.trim().length
	if (length < 1) return 'Write a reply first.'
	if (length > REPLY_MAX) return `Keep it under ${REPLY_MAX} characters.`
	return null
}

/** Ratings are stored 1–10 and shown as five stars in half steps. */
export const ratingToStars = (rating: number) => rating / 2
export const starsToRating = (stars: number) => Math.round(stars * 2)
