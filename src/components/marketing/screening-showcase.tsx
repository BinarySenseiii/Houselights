/* eslint-disable @next/next/no-img-element */
import { Coffee, Mic, Pause, Volume2 } from 'lucide-react'
import Image from 'next/image'
import { Circled } from '@/components/brand/scribble'
import { UserAvatar } from '@/components/user/user-avatar'
import { notoUrl } from '@/features/movie-night/chat-media'
import { backdropUrl, type MovieSummary } from '@/features/movies/movie'

const WAVE = [3, 6, 9, 5, 11, 14, 8, 12, 6, 9, 13, 7, 4, 10, 12, 6, 3, 8, 11, 5, 7, 9, 4, 6]

const FEATURES = [
	{
		title: 'One remote for the room',
		body: 'The host plays, pauses and seeks for everyone. Or hand the remote to the whole room.',
	},
	{
		title: 'Need a break? Vote on it',
		body: 'Anyone can ask for an intermission. If the room agrees, the film pauses for everybody.',
	},
	{
		title: 'Chat that feels like a sofa',
		body: 'Messages, stickers, GIFs and voice notes, right beside the film. Never over it.',
	},
]

/** The screening room, drawn as a still: a film frame in sync, an AFK vote, and the chat beside it. */
export function ScreeningShowcase({ movie }: { movie: MovieSummary | null }) {
	const backdrop = movie ? backdropUrl(movie.backdropPath, 'w1280') : null
	return (
		<section className="grain relative overflow-hidden bg-velvet py-24 text-[#f5eee8]">
			<div
				aria-hidden
				className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,rgba(234,42,49,0.22),transparent_70%)]"
			/>
			<div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
				<div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-end">
					<div>
						<h2 className="text-5xl leading-[0.9] sm:text-6xl">
							The screening room keeps everyone on the <Circled>same frame</Circled>
						</h2>
					</div>
					<ul className="grid gap-6 sm:grid-cols-3">
						{FEATURES.map(f => (
							<li key={f.title}>
								<h3 className="text-xl leading-tight">{f.title}</h3>
								<p className="mt-2 text-sm text-[#f5eee8]/70">{f.body}</p>
							</li>
						))}
					</ul>
				</div>

				<div
					className="mt-14 grid gap-4 rounded-2xl bg-black/30 p-3 ring-1 ring-white/10 sm:p-4 lg:grid-cols-[minmax(0,1fr)_20rem]"
					aria-hidden
				>
					<div className="relative aspect-video overflow-hidden rounded-xl bg-black">
						{backdrop && (
							<Image
								src={backdrop}
								alt=""
								fill
								sizes="(min-width: 1024px) 60vw, 100vw"
								className="object-cover opacity-90"
							/>
						)}
						<div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
						<div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-xs backdrop-blur">
							<span className="size-1.5 animate-bulb rounded-full bg-bulb" /> In sync with 5 people
						</div>
						<div className="absolute top-3 right-3 w-[min(17rem,70%)] rounded-lg bg-[#1a1317]/95 p-3 text-sm shadow-xl ring-1 ring-white/10">
							<p className="flex items-center gap-2 font-semibold">
								<Coffee className="size-4 text-bulb" /> Jordan is going AFK
							</p>
							<p className="mt-1 text-xs text-[#f5eee8]/70">Pause the film for them? 22 seconds left</p>
							<div className="mt-2 flex gap-2">
								<span className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold">Pause (3)</span>
								<span className="rounded-md bg-white/10 px-2.5 py-1 text-xs">Keep going (1)</span>
							</div>
						</div>
						<div className="absolute inset-x-0 bottom-0 p-4">
							<div className="h-1 rounded-full bg-white/20">
								<div className="h-full w-[58%] rounded-full bg-primary" />
							</div>
							<div className="mt-2 flex items-center gap-3 text-xs text-[#f5eee8]/80">
								<Pause className="size-4 fill-current" />
								<Volume2 className="size-4" />
								<span className="tabular-nums">1:02:14 / 1:47:30</span>
								<span className="ml-auto truncate">{movie?.title ?? 'Tonight’s film'}</span>
							</div>
						</div>
					</div>

					<div className="flex flex-col gap-3 rounded-xl bg-[#1a1317] p-4 text-sm ring-1 ring-white/10">
						<p className="font-display text-xl font-bold">Chat</p>
						<div className="flex gap-2.5">
							<UserAvatar name="Ayesha Khan" size="sm" />
							<div>
								<p className="text-xs text-[#f5eee8]/60">Ayesha, 9:14 PM</p>
								<p>do NOT go in the basement</p>
							</div>
						</div>
						<div className="flex gap-2.5">
							<UserAvatar name="Mei Tan" size="sm" />
							<div>
								<p className="text-xs text-[#f5eee8]/60">Mei, 9:14 PM</p>
								<img src={notoUrl('1f631')} alt="" width={64} height={64} loading="lazy" className="mt-1 size-16" />
							</div>
						</div>
						<div className="flex gap-2.5">
							<UserAvatar name="Sam Ortiz" size="sm" />
							<div className="min-w-0 flex-1">
								<p className="text-xs text-[#f5eee8]/60">Sam, 9:15 PM</p>
								<div className="mt-1 flex items-center gap-2 rounded-xl bg-white/5 px-2.5 py-2 ring-1 ring-white/10">
									<span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary">
										<Mic className="size-3.5" />
									</span>
									<span className="flex h-6 flex-1 items-center gap-[2px]">
										{WAVE.map((v, i) => (
											<span
												key={i}
												className="block flex-1 rounded-full"
												style={{
													height: `${(v / 14) * 100}%`,
													background: i < 9 ? '#ea2a31' : 'rgba(245,238,232,.35)',
												}}
											/>
										))}
									</span>
									<span className="text-xs text-[#f5eee8]/60 tabular-nums">0:07</span>
								</div>
							</div>
						</div>
						<div className="mt-auto rounded-md bg-white/5 px-3 py-2 text-[#f5eee8]/50 ring-1 ring-white/10">
							Write a message
						</div>
					</div>
				</div>
			</div>
		</section>
	)
}
