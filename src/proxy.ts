import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_HINT_COOKIE } from '@/features/auth/session-cookie'

/**
 * Sends signed-out visitors from account-only pages to sign-in before anything renders, and back afterwards.
 * The cookie is only a hint set by the browser after Firebase signs someone in; the pages still check the
 * real session, and Firestore's rules guard the data.
 */
export function proxy(request: NextRequest) {
	if (request.cookies.get(SESSION_HINT_COOKIE)?.value === '1') return NextResponse.next()
	const url = request.nextUrl.clone()
	url.pathname = '/sign-in'
	url.search = `?next=${encodeURIComponent(`${request.nextUrl.pathname}${request.nextUrl.search}`)}`
	return NextResponse.redirect(url)
}

export const config = {
	matcher: ['/nights', '/nights/:path*', '/settings'],
}
