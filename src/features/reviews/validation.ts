export const REVIEW_MIN = 10
export const REVIEW_MAX = 4000

export const validateReview = (body: string): string | null => {
	const length = body.trim().length
	if (length < REVIEW_MIN) return `Write at least ${REVIEW_MIN} characters.`
	if (length > REVIEW_MAX) return `Keep it under ${REVIEW_MAX} characters.`
	return null
}
