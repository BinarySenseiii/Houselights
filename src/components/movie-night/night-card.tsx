import { Clapperboard, Users } from 'lucide-react'
import Image from 'next/image'
import { type ReactNode } from 'react'
import { Link } from '@/components/layout/page-transition'
import { nightHref, type Night } from '@/features/movie-night/night-repository'
import { cn } from '@/lib/utils'

/** The date as a ticket's stub: big day, short month, weekday and time. */
function DateStub({ date, past }: { date: Date | null; past?: boolean }) {
	if (!date)
		return (
			<div className="flex w-20 shrink-0 flex-col items-center justify-center text-center sm:w-24">
				<span className="font-display text-2xl leading-none font-extrabold">TBD</span>
				<span className="mt-1 text-[11px] text-muted-foreground">No date yet</span>
			</div>
		)
	return (
		<div
			className={cn(
				'flex w-20 shrink-0 flex-col items-center justify-center text-center sm:w-24',
				past && 'opacity-60',
			)}
		>
			<span className="text-xs font-semibold text-primary">
				{date.toLocaleDateString(undefined, { month: 'short' })}
			</span>
			<span className="font-display text-5xl leading-none font-extrabold">{date.getDate()}</span>
			<span className="mt-1 text-[11px] text-muted-foreground">
				{date.toLocaleDateString(undefined, { weekday: 'short' })},{' '}
				{date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
			</span>
		</div>
	)
}

/** A movie night as a ticket stub: date, name, the film (or that it's still being picked) and who's coming. */
export function NightCard({
	night,
	past,
	footer,
	linked = true,
}: {
	night: Night
	past?: boolean
	footer?: ReactNode
	linked?: boolean
}) {
	const when = night.scheduledAt?.toDate() ?? null
	const body = (
		<div
			className="ticket flex items-stretch overflow-hidden rounded-xl border bg-card transition-colors group-hover:border-primary/50"
			style={{ ['--tear' as string]: '50%' }}
		>
			<DateStub date={when} past={past} />
			<div className="my-3 border-l border-dashed" aria-hidden />
			<div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-4">
				<h3 className="truncate font-sans text-lg leading-tight font-semibold tracking-normal">{night.title}</h3>
				<p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
					<Clapperboard className="size-3.5 shrink-0" aria-hidden />
					{night.picked ? (
						<span className="truncate text-foreground">{night.picked.title}</span>
					) : (
						'Film not picked yet'
					)}
				</p>
				<p className="flex items-center gap-1.5 text-xs text-muted-foreground">
					<Users className="size-3.5" aria-hidden />
					{night.members.length} going, hosted by {night.hostName}
				</p>
				{footer}
			</div>
			{night.picked?.poster && (
				<div className="relative hidden w-20 shrink-0 sm:block">
					<Image src={night.picked.poster} alt="" fill sizes="80px" className="object-cover" />
				</div>
			)}
		</div>
	)
	return linked ? (
		<Link
			href={nightHref(night.id)}
			className="group block rounded-xl"
			aria-label={`${night.title}${when ? `, ${when.toLocaleString()}` : ''}`}
		>
			{body}
		</Link>
	) : (
		<div className="group">{body}</div>
	)
}
