'use client'

import { useQuery } from '@tanstack/react-query'
import { CirclePlay, Link2, Plus, Tv } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type Night } from '@/features/movie-night/night-repository'
import { checkVideoUrl, formatClock, hashUrl, parseYouTubeId, type WatchSource } from '@/features/movie-night/playback'

type PreviewState =
	| { status: 'idle' }
	| { status: 'loading' }
	| { status: 'ready'; duration: number | null; width: number; height: number }
	| { status: 'error'; message: string }

const PREVIEW_TIMEOUT_MS = 20_000

/** Why a <video> element refused a file, in words. */
const mediaErrorMessage = (code?: number) =>
	code === 2
		? 'The video couldn’t be downloaded. Check the link works in a new tab, and that the file isn’t private.'
		: code === 3
			? 'The file is damaged or uses a codec browsers can’t decode. Re-export it as MP4 (H.264 and AAC) or WebM.'
			: 'This link can’t be played. It may be private, expired, a web page rather than a file, or in a format browsers don’t support. Use a direct MP4 (H.264) or WebM link.'

type Pick = (s: WatchSource) => Promise<void>

/** A video file the host has a link to (Cloudinary, S3, Bunny, Dropbox…), previewed before anyone else sees it. */
function UrlPicker({ onPick }: { onPick: Pick }) {
	const [link, setLink] = useState('')
	const [checked, setChecked] = useState<{ url: string; title: string } | null>(null)
	const [title, setTitle] = useState('')
	const [inputError, setInputError] = useState<string | null>(null)
	const [preview, setPreview] = useState<PreviewState>({ status: 'idle' })
	const [adding, setAdding] = useState(false)

	// A file that never starts loading gets an answer instead of an endless spinner.
	useEffect(() => {
		if (preview.status !== 'loading') return
		const timer = window.setTimeout(
			() =>
				setPreview({
					status: 'error',
					message: 'The video is taking too long to load. Check the link opens in a new tab, or try a smaller file.',
				}),
			PREVIEW_TIMEOUT_MS,
		)
		return () => window.clearTimeout(timer)
	}, [preview.status, checked?.url])

	const check = (e: React.FormEvent) => {
		e.preventDefault()
		const result = checkVideoUrl(link)
		if (!result.ok) {
			setInputError(result.error)
			setChecked(null)
			setPreview({ status: 'idle' })
			return
		}
		setInputError(null)
		setChecked({ url: result.url, title: result.title })
		setTitle(result.title)
		setPreview({ status: 'loading' })
	}

	const add = async () => {
		if (!checked || preview.status !== 'ready') return
		setAdding(true)
		try {
			await onPick({
				kind: 'url',
				id: hashUrl(checked.url),
				title: title.trim().slice(0, 120) || checked.title,
				url: checked.url,
				poster: '',
				duration: preview.duration,
			})
		} finally {
			setAdding(false)
		}
	}

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Paste a direct link to a video file (MP4 or WebM), for example from Cloudinary, Amazon S3, Bunny or Dropbox.
				Everyone’s browser loads it from there, in sync.
			</p>
			<form onSubmit={check}>
				<Field data-invalid={!!inputError}>
					<div className="flex gap-2">
						<InputGroup>
							<InputGroupAddon>
								<Link2 />
							</InputGroupAddon>
							<InputGroupInput
								value={link}
								onChange={e => {
									setLink(e.target.value)
									setInputError(null)
								}}
								placeholder="https://…/film.mp4"
								aria-label="Video URL"
								aria-invalid={!!inputError}
							/>
						</InputGroup>
						<Button type="submit" variant="outline" disabled={!link.trim()}>
							Preview
						</Button>
					</div>
					<FieldError>{inputError}</FieldError>
				</Field>
			</form>
			{checked && (
				<div className="space-y-3">
					<div className="relative aspect-video overflow-hidden rounded-lg bg-black">
						<video
							key={checked.url}
							src={checked.url}
							controls
							playsInline
							preload="metadata"
							className="h-full w-full"
							onLoadedMetadata={e => {
								const v = e.currentTarget
								if (!v.videoWidth)
									return setPreview({
										status: 'error',
										message: 'That file has no picture: it looks like an audio file. Use a video file.',
									})
								setPreview({
									status: 'ready',
									duration: Number.isFinite(v.duration) ? Math.round(v.duration) : null,
									width: v.videoWidth,
									height: v.videoHeight,
								})
							}}
							onError={e => setPreview({ status: 'error', message: mediaErrorMessage(e.currentTarget.error?.code) })}
						/>
						{preview.status === 'loading' && (
							<div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-sm text-white">
								<Spinner /> Checking the video…
							</div>
						)}
					</div>
					{preview.status === 'error' && (
						<Alert variant="destructive">
							<AlertTitle>Can’t use this video</AlertTitle>
							<AlertDescription>{preview.message}</AlertDescription>
						</Alert>
					)}
					{preview.status === 'ready' && (
						<>
							<p className="text-xs text-muted-foreground">
								Plays in this browser{preview.duration ? `, ${formatClock(preview.duration)} long` : ''},{' '}
								{preview.width}×{preview.height}
							</p>
							<div className="flex flex-wrap items-end gap-2">
								<Field className="min-w-48 flex-1">
									<FieldLabel htmlFor="source-title">Title everyone sees</FieldLabel>
									<Input id="source-title" value={title} maxLength={120} onChange={e => setTitle(e.target.value)} />
								</Field>
								<Button onClick={add} disabled={adding}>
									{adding ? <Spinner /> : <Plus />} Start the screening
								</Button>
							</div>
						</>
					)}
					<p className="text-xs text-muted-foreground">
						Only share videos you have the right to show. The file must stay reachable at this link for everyone during
						the screening.
					</p>
				</div>
			)}
		</div>
	)
}

function YouTubePicker({ night, onPick }: { night: Night; onPick: Pick }) {
	const [link, setLink] = useState('')
	const [error, setError] = useState<string | null>(null)
	const picked = night.picked
	const trailer = useQuery({
		queryKey: ['trailer', picked?.tmdbId],
		enabled: !!picked,
		staleTime: 60 * 60_000,
		queryFn: async () => {
			const res = await fetch(`/api/movies/${picked!.tmdbId}`)
			if (!res.ok) return null
			return ((await res.json()) as { trailerKey: string | null }).trailerKey
		},
	})

	const submit = async (e: React.FormEvent) => {
		e.preventDefault()
		const id = parseYouTubeId(link)
		if (!id) return setError('That isn’t a YouTube link. Paste the address of a YouTube video.')
		await onPick({
			kind: 'youtube',
			id,
			title: 'YouTube video',
			url: null,
			poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
			duration: null,
		})
	}

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Any YouTube video whose owner allows it to play on other sites. If the owner doesn’t, YouTube shows a message
				instead.
			</p>
			{picked && trailer.data && (
				<Button
					variant="outline"
					onClick={() =>
						onPick({
							kind: 'youtube',
							id: trailer.data!,
							title: `${picked.title}: trailer`,
							url: null,
							poster: picked.poster,
							duration: null,
						})
					}
				>
					<CirclePlay /> Play the {picked.title} trailer
				</Button>
			)}
			<form onSubmit={submit}>
				<Field data-invalid={!!error}>
					<div className="flex gap-2">
						<Input
							value={link}
							onChange={e => {
								setLink(e.target.value)
								setError(null)
							}}
							placeholder="https://www.youtube.com/watch?v=…"
							aria-label="YouTube link"
							aria-invalid={!!error}
						/>
						<Button type="submit" variant="outline" disabled={!link.trim()}>
							Play
						</Button>
					</div>
					<FieldError>{error}</FieldError>
				</Field>
			</form>
		</div>
	)
}

function StreamingPicker({ night, onPick }: { night: Night; onPick: Pick }) {
	const picked = night.picked
	if (!picked)
		return (
			<p className="text-sm text-muted-foreground">
				Pick the night’s film on the night page first. Then everyone can start it on their own streaming service at the
				same moment.
			</p>
		)
	return (
		<div className="space-y-4">
			<p className="text-sm">
				Everyone opens <b>{picked.title}</b> on their own streaming service. You start a 10-second countdown and
				everyone presses play when it hits zero; pausing here tells everyone to pause.
			</p>
			<p className="text-xs text-muted-foreground">
				Each person needs access to the service. Nothing is streamed through Houselights.
			</p>
			<Button
				onClick={() =>
					onPick({
						kind: 'external',
						id: picked.tmdbId,
						title: picked.title,
						url: null,
						poster: picked.poster,
						duration: null,
					})
				}
			>
				<Tv /> Watch {picked.title} together
			</Button>
		</div>
	)
}

/** How the host chooses what the room watches. */
export function SourcePicker({ night, onPick }: { night: Night; onPick: Pick }) {
	return (
		<Tabs defaultValue={night.picked ? 'external' : 'url'}>
			<TabsList className="mb-5 w-full sm:w-auto">
				<TabsTrigger value="external">Streaming service</TabsTrigger>
				<TabsTrigger value="youtube">YouTube</TabsTrigger>
				<TabsTrigger value="url">Video link</TabsTrigger>
			</TabsList>
			<TabsContent value="external">
				<StreamingPicker night={night} onPick={onPick} />
			</TabsContent>
			<TabsContent value="youtube">
				<YouTubePicker night={night} onPick={onPick} />
			</TabsContent>
			<TabsContent value="url">
				<UrlPicker onPick={onPick} />
			</TabsContent>
		</Tabs>
	)
}
