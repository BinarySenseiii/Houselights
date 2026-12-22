import { Clapperboard } from 'lucide-react'
import { Link } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'
import { type WatchSource } from '@/features/movie-night/playback'
import { can, type NightRole } from '@/features/movie-night/night-roles'

export function ScreeningBanner({
	nightId,
	source,
	role,
}: {
	nightId: string
	source: WatchSource | null
	role: NightRole
}) {
	return (
		<div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
			<span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
				<Clapperboard className="size-5" aria-hidden />
				{source && (
					<span
						className="absolute -top-0.5 -right-0.5 size-3 animate-bulb rounded-full border-2 border-card bg-bulb"
						aria-hidden
					/>
				)}
			</span>
			<div className="min-w-0 flex-1">
				<p className="font-semibold">{source ? `Now showing: ${source.title}` : 'The screening room'}</p>
				<p className="text-sm text-muted-foreground">
					{source
						? 'The film is on. Join to watch in sync and chat.'
						: can(role, 'start-screening')
							? 'Play a video link or a YouTube film in sync, or start a countdown for everyone’s own streaming service.'
							: 'When the host starts the film, you’ll watch it here in sync with everyone.'}
				</p>
			</div>
			<Button asChild variant={source ? 'default' : 'outline'} size="lg">
				<Link href={`/nights/${nightId}/screening`}>{source ? 'Join the screening' : 'Open the screening room'}</Link>
			</Button>
		</div>
	)
}
