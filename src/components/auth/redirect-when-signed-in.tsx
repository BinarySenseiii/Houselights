'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { usePageTransition } from '@/components/layout/page-transition'
import { useAuth } from '@/features/auth/auth-provider'
import { safeNextPath } from '@/features/auth/session-cookie'

/** On the sign-in and sign-up pages: once someone is signed in, take them where they were going. */
export function RedirectWhenSignedIn() {
	const { status } = useAuth()
	const params = useSearchParams()
	const { navigate } = usePageTransition()
	const next = safeNextPath(params.get('next'))
	useEffect(() => {
		if (status === 'signed-in') navigate(next, { replace: true })
	}, [status, next, navigate])
	return null
}

export function useNextPath() {
	return safeNextPath(useSearchParams().get('next'))
}
