'use client'

import { Underlined } from '@/components/brand/scribble'
import { Link } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-provider'

export function FinalCta() {
	const { user } = useAuth()
	return (
		<section className="mx-auto max-w-7xl px-4 py-28 text-center sm:px-6 lg:px-8">
			<h2 className="mx-auto max-w-4xl text-6xl leading-[0.88] sm:text-8xl">
				Pick a night. We’ll <Underlined>dim the lights</Underlined>.
			</h2>
			<p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">Free to use. Bring your own snacks.</p>
			<Button size="lg" className="mt-9 h-12 px-8 text-base" asChild>
				<Link href={user ? '/nights' : '/sign-up'}>{user ? 'Plan the next one' : 'Host your first movie night'}</Link>
			</Button>
		</section>
	)
}
