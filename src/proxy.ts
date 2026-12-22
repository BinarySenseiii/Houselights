import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_HINT_COOKIE } from '@/features/auth/session-cookie'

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
