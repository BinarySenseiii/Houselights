import { getTmdbData } from '@/api/client'
import { Night } from '@/features/nights/firestore'
import { WatchSource, checkVideoUrl, formatClock, hashUrl, parseYouTubeId } from '@/features/nights/watch'
import { Alert, AspectRatio, Button, Group, Loader, SegmentedControl, Stack, Text, TextInput } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import ms from 'ms'
import React, { useEffect, useState } from 'react'
import { BsLink45Deg, BsPlusLg, BsYoutube } from 'react-icons/bs'

type PreviewState = { status: 'idle' } | { status: 'loading' } | { status: 'ready'; duration: number | null; width: number; height: number } | { status: 'error'; message: string }

const PREVIEW_TIMEOUT_MS = 20_000

/** Why a <video> element refused a file, in words. */
const mediaErrorMessage = (code?: number) =>
	code === 2
		? 'The video couldn’t be downloaded. Check the link works in a new tab, and that the file isn’t private.'
		: code === 3
		? 'The file is damaged or uses a codec browsers can’t decode. Re-export it as MP4 (H.264 and AAC) or WebM.'
		: 'This link can’t be played. It may be private, expired, a web page rather than a file, or in a format browsers don’t support. Use a direct MP4 (H.264) or WebM link.'

/** A video the host has the file link for, such as one uploaded to Cloudinary. Previewed before anyone else sees it. */
const UrlPicker = ({ onPick }: { onPick: (s: WatchSource) => Promise<void> }) => {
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
			() => setPreview({ status: 'error', message: 'The video is taking too long to load. Check the link opens in a new tab, or try a smaller file.' }),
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
		<Stack spacing="sm">
			<Text size="sm" color="dimmed">
				Paste a direct link to a video file (MP4 or WebM), for example from Cloudinary, Amazon S3, Bunny or Dropbox. Everyone’s browser loads it from there, in sync.
			</Text>
			<form onSubmit={check}>
				<Group spacing="xs" align="flex-start" noWrap>
					<TextInput
						className="flex-1"
						icon={<BsLink45Deg size={16} />}
						placeholder="https://res.cloudinary.com/…/video/upload/…/film.mp4"
						aria-label="Video URL"
						value={link}
						onChange={e => {
							setLink(e.currentTarget.value)
							setInputError(null)
						}}
						error={inputError}
					/>
					<Button type="submit" variant="default" disabled={!link.trim()}>
						Preview
					</Button>
				</Group>
			</form>

			{checked && (
				<Stack spacing="sm">
					<AspectRatio ratio={16 / 9}>
						<div className="relative overflow-hidden rounded-md bg-black">
							<video
								key={checked.url}
								src={checked.url}
								controls
								playsInline
								preload="metadata"
								className="w-full h-full bg-black"
								onLoadedMetadata={e => {
									const v = e.currentTarget
									if (!v.videoWidth) {
										setPreview({ status: 'error', message: 'That file has no picture: it looks like an audio file. Use a video file.' })
										return
									}
									setPreview({ status: 'ready', duration: Number.isFinite(v.duration) ? Math.round(v.duration) : null, width: v.videoWidth, height: v.videoHeight })
								}}
								onError={e => setPreview({ status: 'error', message: mediaErrorMessage(e.currentTarget.error?.code) })}
							/>
							{preview.status === 'loading' && (
								<div className="absolute inset-0 flex items-center justify-center gap-2 pointer-events-none" style={{ background: 'rgba(21,22,26,0.6)' }}>
									<Loader size="sm" />
									<Text size="sm">Checking the video…</Text>
								</div>
							)}
						</div>
					</AspectRatio>
					{preview.status === 'error' && (
						<Alert color="red" variant="light" title="Can’t use this video">
							{preview.message}
						</Alert>
					)}
					{preview.status === 'ready' && (
						<>
							<Text size="xs" color="dimmed">
								Plays in this browser
								{preview.duration ? ` · ${formatClock(preview.duration)}` : ''} · {preview.width}×{preview.height}
							</Text>
							<Group spacing="xs" align="flex-end" noWrap>
								<TextInput
									className="flex-1"
									label="Title everyone sees"
									value={title}
									maxLength={120}
									onChange={e => setTitle(e.currentTarget.value)}
								/>
								<Button leftIcon={<BsPlusLg size={14} />} onClick={add} loading={adding}>
									Add to movie night
								</Button>
							</Group>
						</>
					)}
					<Text size="xs" color="dimmed">
						Only share videos you have the right to show. The file must stay reachable at this link for everyone during the screening.
					</Text>
				</Stack>
			)}
		</Stack>
	)
}

interface TmdbVideo {
	key: string
	site: string
	type: string
	official: boolean
	name: string
}

const YouTubePicker = ({ night, onPick }: { night: Night; onPick: (s: WatchSource) => Promise<void> }) => {
	const [link, setLink] = useState('')
	const [error, setError] = useState<string | null>(null)
	const picked = night.picked
	const trailer = useQuery({
		queryKey: ['tmdb/movie/videos', picked?.tmdbId],
		queryFn: () => getTmdbData<{ results: TmdbVideo[] }>(`/movie/${picked?.tmdbId}/videos`),
		enabled: !!picked,
		select: d =>
			d.results
				.filter(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
				.sort((a, b) => Number(b.official) - Number(a.official) || Number(b.type === 'Trailer') - Number(a.type === 'Trailer'))[0] ?? null,
		staleTime: ms('1h'),
	})

	const submitLink = async (e: React.FormEvent) => {
		e.preventDefault()
		const id = parseYouTubeId(link)
		if (!id) {
			setError('That isn’t a YouTube link. Paste the address of a YouTube video.')
			return
		}
		await onPick({ kind: 'youtube', id, title: 'YouTube video', url: null, poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, duration: null })
	}

	return (
		<Stack spacing="sm">
			<Text size="sm" color="dimmed">
				Any YouTube video whose owner allows it to play on other sites. If the owner doesn’t, YouTube shows a message instead.
			</Text>
			{picked && trailer.data && (
				<Group>
					<Button
						variant="default"
						leftIcon={<BsYoutube />}
						onClick={() =>
							onPick({ kind: 'youtube', id: trailer.data!.key, title: `${picked.title}: ${trailer.data!.name}`, url: null, poster: picked.poster, duration: null })
						}
					>
						Play the {picked.title} trailer
					</Button>
				</Group>
			)}
			<form onSubmit={submitLink}>
				<Group spacing="xs" align="flex-start" noWrap>
					<TextInput
						className="flex-1"
						placeholder="https://www.youtube.com/watch?v=…"
						aria-label="YouTube link"
						value={link}
						onChange={e => {
							setLink(e.currentTarget.value)
							setError(null)
						}}
						error={error}
					/>
					<Button type="submit" variant="default" disabled={!link.trim()}>
						Play
					</Button>
				</Group>
			</form>
		</Stack>
	)
}

const StreamingPicker = ({ night, onPick }: { night: Night; onPick: (s: WatchSource) => Promise<void> }) => {
	const picked = night.picked
	if (!picked)
		return (
			<Text size="sm" color="dimmed">
				Pick the night’s movie on the night page first. Then everyone can start it on their own streaming service at the same moment.
			</Text>
		)
	return (
		<Stack spacing="sm">
			<Text size="sm">
				Everyone opens <b>{picked.title}</b> on their own streaming service. You start a 10-second countdown and everyone presses play when it hits zero; pausing here tells everyone to pause.
			</Text>
			<Text size="xs" color="dimmed">
				Each person needs access to the service. Nothing is streamed through ReelRiot.
			</Text>
			<Group>
				<Button onClick={() => onPick({ kind: 'external', id: picked.tmdbId, title: picked.title, url: null, poster: picked.poster, duration: null })}>
					Watch {picked.title} together
				</Button>
			</Group>
		</Stack>
	)
}

type Tab = 'external' | 'youtube' | 'url'

/** How the host chooses what the room watches. */
const SourcePicker = ({ night, onPick }: { night: Night; onPick: (s: WatchSource) => Promise<void> }) => {
	const [tab, setTab] = useState<Tab>(night.picked ? 'external' : 'url')
	return (
		<Stack spacing="md">
			<SegmentedControl
				value={tab}
				onChange={v => setTab(v as Tab)}
				data={[
					{ value: 'external', label: 'On a streaming service' },
					{ value: 'youtube', label: 'YouTube' },
					{ value: 'url', label: 'Custom video URL' },
				]}
			/>
			{tab === 'external' && <StreamingPicker night={night} onPick={onPick} />}
			{tab === 'youtube' && <YouTubePicker night={night} onPick={onPick} />}
			{tab === 'url' && <UrlPicker onPick={onPick} />}
		</Stack>
	)
}

export default SourcePicker
