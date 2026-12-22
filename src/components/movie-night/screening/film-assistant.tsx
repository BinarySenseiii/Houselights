'use client'

import { Eraser, Info, RotateCcw, SendHorizontal, Sparkles, Square, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { clockOf, filmFor, problemText, QUESTION_MAX } from '@/features/assistant/assistant'
import { useAssistantStatus, useFilmAssistant, type AssistantTurn } from '@/features/assistant/use-film-assistant'
import { type PickedMovie } from '@/features/movie-night/night-repository'
import { expectedPosition, type PlaybackState } from '@/features/movie-night/playback'
import { useNow } from '@/hooks/use-now'

const SUGGESTIONS = ['Recap what’s happened so far', 'Who are the main characters?', 'Explain what’s going on']

function Answer({ turn, onRetry }: { turn: AssistantTurn; onRetry: () => void }) {
	if (turn.status === 'thinking')
		return (
			<p className="flex items-center gap-2 text-sm text-muted-foreground">
				<Spinner className="size-3.5" /> Thinking…
			</p>
		)
	if (turn.status === 'error')
		return (
			<div className="flex flex-wrap items-center gap-2 text-sm text-destructive">
				<span>{problemText(turn.problem ?? 'unavailable', turn.retryAfter)}</span>
				{!['not-configured', 'daily-limit', 'quota'].includes(turn.problem ?? '') && (
					<Button size="sm" variant="ghost" className="h-7 px-2" onClick={onRetry}>
						<RotateCcw /> Try again
					</Button>
				)}
			</div>
		)
	return (
		<div className="text-sm leading-relaxed whitespace-pre-wrap">
			{turn.answer}
			{turn.status === 'answering' && (
				<span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-current align-text-bottom" />
			)}
			{turn.status === 'stopped' && <span className="ml-1 text-muted-foreground">(stopped)</span>}
		</div>
	)
}

export function FilmAssistant({
	state,
	serverNow,
	picked,
	onClose,
}: {
	state: PlaybackState
	serverNow: () => number
	picked: PickedMovie | null
	onClose: () => void
}) {
	const status = useAssistantStatus(true)
	const { turns, ask, stop, clear, busy } = useFilmAssistant()
	const [draft, setDraft] = useState('')
	const [usePick, setUsePick] = useState(true)
	const list = useRef<HTMLDivElement>(null)
	const input = useRef<HTMLTextAreaElement>(null)
	useNow(1000)

	const source = state.source
	const film = filmFor(source, picked, usePick)
	const position = expectedPosition(state, serverNow())

	useEffect(() => {
		input.current?.focus()
	}, [])

	useEffect(() => {
		const el = list.current
		if (el) el.scrollTop = el.scrollHeight
	}, [turns])

	const send = (question: string) => {
		if (!question.trim() || busy) return
		setDraft('')
		void ask(question, {
			tmdbId: film.tmdbId,
			sourceTitle: source?.title ?? '',
			position: expectedPosition(state, serverNow()),
		})
	}

	const configured = status.data?.configured !== false

	return (
		<section
			className="flex flex-col rounded-xl border bg-card"
			aria-labelledby="film-assistant-title"
			onKeyDown={e => {
				if (e.key === 'Escape') onClose()
			}}
		>
			<header className="flex items-center gap-2 border-b px-4 py-3">
				<Sparkles className="size-4 text-primary" aria-hidden />
				<h2 id="film-assistant-title" className="font-sans text-sm font-semibold">
					Film assistant
				</h2>
				<div className="ml-auto flex items-center gap-1">
					{turns.length > 0 && (
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									size="icon"
									variant="ghost"
									className="size-8"
									onClick={clear}
									aria-label="Clear the conversation"
								>
									<Eraser />
								</Button>
							</TooltipTrigger>
							<TooltipContent>Clear the conversation</TooltipContent>
						</Tooltip>
					)}
					<Button size="icon" variant="ghost" className="size-8" onClick={onClose} aria-label="Close the assistant">
						<X />
					</Button>
				</div>
			</header>

			<div className="space-y-2 border-b bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
				<p className="flex gap-2">
					<Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
					<span>
						{film.label ? (
							<>
								It knows <strong className="text-foreground">{film.label}</strong> from TMDB (synopsis, main cast,
								director) and that you’re at{' '}
								<strong className="text-foreground tabular-nums">{clockOf(position)}</strong>.
							</>
						) : (
							<>
								This video isn’t linked to a film, so it only knows that you’re at{' '}
								<strong className="text-foreground tabular-nums">{clockOf(position)}</strong>. It can’t tell you about
								the plot or characters.
							</>
						)}{' '}
						It can’t see or hear the video, so it doesn’t know who’s on screen.
					</span>
				</p>
				{source?.kind !== 'external' && picked && (
					<div className="flex items-center gap-2">
						<Switch id="assistant-use-pick" checked={usePick} onCheckedChange={setUsePick} />
						<Label htmlFor="assistant-use-pick" className="text-xs font-normal">
							We’re watching tonight’s pick, {picked.title}
						</Label>
					</div>
				)}
				{!!status.data?.models.length && (
					<p>
						Runs on free, open models: {status.data.models[0]}
						{status.data.models.length > 1 ? ', with backups when it’s busy' : ''}. Each person can ask 4 questions a
						minute and 40 a day.
					</p>
				)}
			</div>

			{!configured ? (
				<div className="px-4 py-6 text-sm">
					<p className="font-medium">The assistant isn’t set up on this site yet.</p>
					<p className="mt-1 text-muted-foreground">
						Whoever runs this site can switch it on with a free Groq or OpenRouter key. The README’s “Film assistant”
						section has the steps.
					</p>
				</div>
			) : (
				<>
					<div
						ref={list}
						className="max-h-[360px] min-h-[120px] space-y-4 overflow-y-auto px-4 py-4"
						aria-live="polite"
					>
						{turns.length === 0 ? (
							<div className="space-y-3">
								<p className="text-sm text-muted-foreground">
									Ask about characters, what’s happened or why something matters. It keeps to what happens before your
									current time.
								</p>
								<div className="flex flex-wrap gap-2">
									{SUGGESTIONS.map(s => (
										<Button key={s} size="sm" variant="outline" className="h-auto py-1.5" onClick={() => send(s)}>
											{s}
										</Button>
									))}
								</div>
							</div>
						) : (
							turns.map(turn => (
								<div key={turn.id} className="space-y-1.5">
									<div className="flex items-start justify-between gap-2">
										<p className="text-sm font-medium">{turn.question}</p>
										<Badge variant="secondary" className="shrink-0 tabular-nums">
											at {clockOf(turn.position)}
										</Badge>
									</div>
									<Answer
										turn={turn}
										onRetry={() =>
											void ask(turn.question, {
												tmdbId: film.tmdbId,
												sourceTitle: source?.title ?? '',
												position: turn.position,
											})
										}
									/>
								</div>
							))
						)}
					</div>

					<form
						className="border-t p-3"
						onSubmit={e => {
							e.preventDefault()
							send(draft)
						}}
					>
						<InputGroup>
							<InputGroupTextarea
								ref={input}
								value={draft}
								onChange={e => setDraft(e.target.value)}
								onKeyDown={e => {
									if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
										e.preventDefault()
										send(draft)
									}
								}}
								maxLength={QUESTION_MAX}
								rows={1}
								placeholder="Ask about the film…"
								aria-label="Question for the film assistant"
								className="max-h-28 min-h-10"
							/>
							<InputGroupAddon align="inline-end">
								{busy ? (
									<InputGroupButton size="icon-xs" onClick={stop} aria-label="Stop the answer">
										<Square className="fill-current" />
									</InputGroupButton>
								) : (
									<InputGroupButton type="submit" size="icon-xs" disabled={!draft.trim()} aria-label="Ask">
										<SendHorizontal />
									</InputGroupButton>
								)}
							</InputGroupAddon>
						</InputGroup>
						<p className="mt-2 text-xs text-muted-foreground">Only you see these questions. AI answers can be wrong.</p>
					</form>
				</>
			)}
		</section>
	)
}
