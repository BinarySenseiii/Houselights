/** Firebase Auth error codes as sentences a person can act on. Unknown codes get a generic retry message. */
const MESSAGES: Record<string, string> = {
	'auth/invalid-credential': 'That email and password don’t match. Check them, or reset your password.',
	'auth/invalid-login-credentials': 'That email and password don’t match. Check them, or reset your password.',
	'auth/wrong-password': 'That email and password don’t match. Check them, or reset your password.',
	'auth/user-not-found': 'That email and password don’t match. Check them, or reset your password.',
	'auth/invalid-email': 'That email address doesn’t look right.',
	'auth/email-already-in-use': 'There’s already an account with that email. Sign in instead.',
	'auth/weak-password': 'Choose a stronger password: at least 8 characters.',
	'auth/password-does-not-meet-requirements':
		'Choose a stronger password: at least 8 characters, with a letter and a number.',
	'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
	'auth/network-request-failed': 'You seem to be offline. Check your connection and try again.',
	'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
	'auth/account-exists-with-different-credential':
		'That email already has an account with a different sign-in method. Sign in with email and password instead.',
	'auth/operation-not-allowed': 'This sign-in method isn’t switched on yet.',
	'auth/user-disabled': 'This account has been disabled.',
	'auth/requires-recent-login': 'For your security, sign in again and retry.',
	'auth/missing-email': 'Enter your email address.',
}

/** Codes that mean the person changed their mind, not that something failed. */
const QUIET = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'])

export const authErrorCode = (error: unknown) =>
	typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : ''

export const isQuietAuthError = (error: unknown) => QUIET.has(authErrorCode(error))

export const authErrorMessage = (error: unknown) =>
	MESSAGES[authErrorCode(error)] ?? 'Something went wrong. Try again in a moment.'
