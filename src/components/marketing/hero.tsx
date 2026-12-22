'use client'

import { motion, useReducedMotion } from 'motion/react'
import { Circled } from '@/components/brand/scribble'
import { Link } from '@/components/layout/page-transition'
import { NightTicket } from '@/components/marketing/night-ticket'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-provider'
import { type MovieSummary } from '@/features/movies/movie'

const EASE = [0.22, 1, 0.36, 1] as const

export function Hero({ featured }: { featured: MovieSummary | null }) {
	const reduced = useReducedMotion()
	const { user } = useAuth()
	const rise = (delay: number) =>
		reduced
			? {}
			: {
					initial: { opacity: 0, y: 28 },
					animate: { opacity: 1, y: 0 },
					transition: { duration: 0.8, delay, ease: EASE },
				}

	return (
		<section className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pt-14 pb-16 sm:px-6 md:pt-20 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] lg:px-8 lg:pt-24">
			<div>
				<h1 className="text-[clamp(3.75rem,11vw,9.5rem)] leading-[0.82] tracking-[-0.02em]">
					<motion.span className="block" {...rise(0)}>
						Lights down.
					</motion.span>
					<motion.span className="block" {...rise(0.12)}>
						<Circled delay={0.9}>Friends</Circled> in.
					</motion.span>
				</h1>
				<motion.p className="mt-8 max-w-[34rem] text-lg text-muted-foreground sm:text-xl" {...rise(0.3)}>
					Houselights is where your group plans movie night, wherever everyone lives. Set a date, shortlist films and
					vote, then press play together. Every player stays in sync, with the chat right beside it.
				</motion.p>
				<motion.div className="mt-9 flex flex-wrap gap-3" {...rise(0.42)}>
					<Button size="lg" className="h-12 px-7 text-base" asChild>
						<Link href={user ? '/nights' : '/sign-up'}>{user ? 'Go to your movie nights' : 'Host a movie night'}</Link>
					</Button>
					<Button size="lg" variant="ghost" className="h-12 px-5 text-base" asChild>
						<a href="#how-it-works">How a night works</a>
					</Button>
				</motion.div>
			</div>
			<motion.div
				className="mx-auto w-full max-w-md lg:mx-0"
				initial={reduced ? false : { opacity: 0, y: 40, rotate: 0 }}
				animate={{ opacity: 1, y: 0, rotate: -3 }}
				transition={{ duration: 1, delay: 0.35, ease: EASE }}
			>
				<NightTicket movie={featured} />
			</motion.div>
		</section>
	)
}
