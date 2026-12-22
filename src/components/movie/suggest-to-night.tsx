'use client'

import { formatDistanceToNowStrict } from 'date-fns'
import { CalendarPlus, Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Link, usePageTransition } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/features/auth/auth-provider'
import { phaseOf } from '@/features/movie-night/logic'
import { addPick, nightHref } from '@/features/movie-night/night-repository'
import { useMyNights } from '@/features/movie-night/use-nights'
import { posterUrl, type MovieSummary } from '@/features/movies/movie'

/**
 * Adds a film to the shortlist of one of your upcoming movie nights. Signed-out visitors are sent to sign up
 * and brought back to the film afterwards.
 */
export function SuggestToNight({ movie, variant = 'button' }: { movie: MovieSummary; variant?: 'button' | 'icon' }) {
	const { user, status } = useAuth()
	const { navigate } = usePageTransition()
	const [open, setOpen] = useState(false)

	const trigger =
		variant === 'icon' ? (
			<Tooltip>
				<TooltipTrigger asChild>
					<DialogTrigger asChild>
						<Button
							size="icon-sm"
							variant="secondary"
							className="shadow-md backdrop-blur"
							aria-label={`Suggest ${movie.title} for a movie night`}
						>
							<Plus />
						</Button>
					</DialogTrigger>
				</TooltipTrigger>
				<TooltipContent>Suggest for a movie night</TooltipContent>
			</Tooltip>
		) : (
			<DialogTrigger asChild>
				<Button size="lg">
					<CalendarPlus /> Suggest for a movie night
				</Button>
			</DialogTrigger>
		)

	return (
		<Dialog
			open={open}
			onOpenChange={next => {
				if (next && status === 'signed-out') {
					navigate(`/sign-up?next=${encodeURIComponent(`/movies/${movie.id}`)}`)
					return
				}
				setOpen(next)
			}}
		>
			{trigger}
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Suggest “{movie.title}”</DialogTitle>
					<DialogDescription>Add it to the shortlist of one of your upcoming movie nights.</DialogDescription>
				</DialogHeader>
				{user && open && <NightChoices movie={movie} onDone={() => setOpen(false)} userId={user.uid} />}
			</DialogContent>
		</Dialog>
	)
}

function NightChoices({ movie, onDone, userId }: { movie: MovieSummary; onDone: () => void; userId: string }) {
	const { user, profile } = useAuth()
	const { navigate } = usePageTransition()
	const { nights, loading } = useMyNights()
	const [busy, setBusy] = useState<string | null>(null)
	const [added, setAdded] = useState<Set<string>>(new Set())
	const upcoming = nights
		.filter(n => n.members.includes(userId) && phaseOf(n.scheduledAt?.toDate() ?? null) !== 'past')
		.sort((a, b) => (a.scheduledAt?.toMillis() ?? Infinity) - (b.scheduledAt?.toMillis() ?? Infinity))

	if (loading)
		return (
			<div className="grid place-items-center py-8">
				<Spinner />
			</div>
		)

	if (!upcoming.length)
		return (
			<div className="space-y-4 py-2 text-sm text-muted-foreground">
				<p>You don’t have an upcoming movie night yet. Plan one, then add this film to its shortlist.</p>
				<Button asChild onClick={onDone}>
					<Link href="/nights?new=1">Plan a movie night</Link>
				</Button>
			</div>
		)

	return (
		<ul className="-mx-2 max-h-80 overflow-y-auto">
			{upcoming.map(night => {
				const done = added.has(night.id)
				return (
					<li key={night.id}>
						<button
							type="button"
							disabled={!!busy || done}
							onClick={async () => {
								if (!user) return
								setBusy(night.id)
								try {
									await addPick(night.id, user, profile, {
										tmdbId: String(movie.id),
										title: movie.title,
										year: movie.year,
										poster: posterUrl(movie.posterPath, 'w185') ?? '',
									})
									setAdded(prev => new Set(prev).add(night.id))
									toast.success(`Added to “${night.title}”`, {
										action: { label: 'Open', onClick: () => navigate(nightHref(night.id)) },
									})
								} catch (err) {
									console.error(err)
									toast.error('Couldn’t add it. The shortlist may be full.')
								} finally {
									setBusy(null)
								}
							}}
							className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-accent disabled:opacity-70"
						>
							<span className="min-w-0 flex-1">
								<span className="block truncate font-medium">{night.title}</span>
								<span className="block text-xs text-muted-foreground">
									{night.scheduledAt
										? formatDistanceToNowStrict(night.scheduledAt.toDate(), { addSuffix: true })
										: 'No date yet'}
								</span>
							</span>
							{busy === night.id ? (
								<Spinner />
							) : done ? (
								<Check className="size-4 text-primary" aria-label="Added" />
							) : (
								<Plus className="size-4" aria-hidden />
							)}
						</button>
					</li>
				)
			})}
		</ul>
	)
}
