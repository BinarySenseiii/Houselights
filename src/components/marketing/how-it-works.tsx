import { Check, Link2, Play } from 'lucide-react'
import { Underlined } from '@/components/brand/scribble'

const STEPS = [
	{
		n: '1',
		title: 'Set a date, send one link',
		body: 'Name the night and pick a time. Share the invite link on WhatsApp or anywhere else; friends tap it and they’re in.',
		detail: (
			<div className="flex items-center gap-2 rounded-md border bg-background/60 px-3 py-2 text-sm">
				<Link2 className="size-4 text-primary" aria-hidden />
				<span className="truncate text-muted-foreground">houselights.app/join/…</span>
				<span className="ml-auto rounded bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
					Copied
				</span>
			</div>
		),
	},
	{
		n: '2',
		title: 'Shortlist it, vote on it',
		body: 'Everyone suggests films from TMDB’s whole catalogue and votes once. The host settles it, or lets the dice decide.',
		detail: (
			<ul className="space-y-1.5 text-sm">
				{[
					['The Thing', 3],
					['Arrival', 2],
				].map(([title, votes]) => (
					<li key={title} className="flex items-center gap-2 rounded-md border bg-background/60 px-3 py-1.5">
						<span className="truncate">{title}</span>
						<span className="ml-auto text-xs text-muted-foreground tabular-nums">{votes} votes</span>
						{votes === 3 && <Check className="size-4 text-primary" aria-label="Leading" />}
					</li>
				))}
			</ul>
		),
	},
	{
		n: '3',
		title: 'Lights down, press play',
		body: 'Watch a video link or a YouTube film in the screening room, perfectly in sync. Or each on your own streaming service, with a shared countdown.',
		detail: (
			<div className="flex items-center gap-3 rounded-md border bg-background/60 px-3 py-2 text-sm">
				<span className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground">
					<Play className="size-3.5 fill-current" aria-hidden />
				</span>
				<span className="text-muted-foreground">Playing for 5 people</span>
				<span className="ml-auto flex items-center gap-1.5 text-xs">
					<span className="size-1.5 animate-bulb rounded-full bg-bulb" aria-hidden /> In sync
				</span>
			</div>
		),
	},
]

export function HowItWorks() {
	return (
		<section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8">
			<h2 className="max-w-2xl text-5xl leading-[0.9] sm:text-6xl">
				A whole night, planned in <Underlined>three steps</Underlined>
			</h2>
			<ol className="mt-14 grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-3">
				{STEPS.map(step => (
					<li key={step.n} className="flex flex-col gap-4 bg-card p-6 sm:p-8">
						<span className="font-display text-7xl leading-none font-extrabold text-primary" aria-hidden>
							{step.n}
						</span>
						<h3 className="text-2xl leading-tight">{step.title}</h3>
						<p className="text-muted-foreground">{step.body}</p>
						<div className="mt-auto pt-2">{step.detail}</div>
					</li>
				))}
			</ol>
		</section>
	)
}
