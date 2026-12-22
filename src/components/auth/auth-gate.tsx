'use client'

import { useEffect, type ReactNode } from 'react'
import { usePageTransition } from '@/components/layout/page-transition'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'

/**
 * Pages that need an account. Signed-out visitors go to sign-in and come back here afterwards. Security is
 * Firestore's rules; this only decides what to show.
 */
export function AuthGate({ children }: { children: ReactNode }) {
	const { status } = useAuth()
	const { navigate } = usePageTransition()

	useEffect(() => {
		if (status !== 'signed-out') return
		const here = `${window.location.pathname}${window.location.search}`
		navigate(`/sign-in?next=${encodeURIComponent(here)}`, { replace: true })
	}, [status, navigate])

	if (status !== 'signed-in')
		return (
			<div className="grid min-h-[60vh] place-items-center" aria-busy="true">
				<Spinner className="size-6 text-primary" />
				<span className="sr-only">Loading</span>
			</div>
		)
	return children
}
