'use client'

import { Mic, SendHorizontal, Square, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { GifView, StickerView } from '@/components/movie-night/chat/chat-media'
import { GifPicker, StickerPicker } from '@/components/movie-night/chat/media-pickers'
import {
	recordingSupported,
	useVoiceRecorder,
	type RecorderProblem,
} from '@/components/movie-night/chat/use-voice-recorder'
import { VoicePlayer } from '@/components/movie-night/chat/voice-player'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAuth } from '@/features/auth/auth-provider'
import { useClientValue } from '@/hooks/use-client-value'
import {
	VOICE_MAX_SECONDS,
	formatDuration,
	kindOf,
	type GifMedia,
	type StickerMedia,
} from '@/features/movie-night/chat-media'
import { MESSAGE_MAX } from '@/features/movie-night/logic'
import {
	deleteMessage,
	loadVoiceNote,
	sendGif,
	sendMessage,
	sendSticker,
	sendVoiceNote,
	type ChatMessage,
	type Night,
} from '@/features/movie-night/night-repository'
import { cn } from '@/lib/utils'

const RECORDER_PROBLEMS: Record<RecorderProblem, string> = {
	unsupported: 'This browser can’t record voice notes.',
	denied: 'Microphone access is blocked. Allow it from the icon at the left of the address bar, then try again.',
	'no-mic': 'No microphone found. Connect one and try again.',
	'too-short': 'That was too short to send. Record for at least a second.',
	failed: 'Recording stopped unexpectedly. Try again.',
}

const timeOf = (m: ChatMessage) =>
	m.createdAt ? m.createdAt.toDate().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : ''

function MessageBody({ m, nightId }: { m: ChatMessage; nightId: string }) {
	switch (kindOf(m)) {
		case 'sticker':
			return m.sticker ? <StickerView sticker={m.sticker} /> : null
		case 'gif':
			return m.gif ? <GifView gif={m.gif} /> : null
		case 'voice':
			return m.voice ? (
				<div className="mt-1 inline-block max-w-full rounded-xl border bg-muted/50 px-2.5 py-2">
					<VoicePlayer
						duration={m.voice.duration}
						wave={m.voice.wave}
						load={() => loadVoiceNote(nightId, m.voice!.voiceId)}
					/>
				</div>
			) : null
		default:
			return <p className="text-sm break-words whitespace-pre-line">{m.body}</p>
	}
}

/** Five bars that rise with your voice while recording. */
function LevelMeter({ level }: { level: number }) {
	return (
		<span className="flex h-5 items-end gap-[3px]" aria-hidden>
			{[0.35, 0.7, 1, 0.7, 0.35].map((w, i) => (
				<span
					key={i}
					className="block w-[3px] rounded-full bg-primary transition-[height] duration-75"
					style={{ height: `${Math.max(15, Math.min(100, level * w * 140))}%` }}
				/>
			))}
		</span>
	)
}

/** The night's chat, shared by the night page and the screening room: text, stickers, GIFs and voice notes. */
export function NightChat({
	night,
	messages,
	className,
	maxHeight = 420,
}: {
	night: Night
	messages: ChatMessage[]
	className?: string
	maxHeight?: number
}) {
	const { user, profile } = useAuth()
	const [body, setBody] = useState('')
	const [sending, setSending] = useState(false)
	const canRecord = useClientValue(recordingSupported, false)
	const scroller = useRef<HTMLDivElement>(null)
	const recorder = useVoiceRecorder(p => toast.error(RECORDER_PROBLEMS[p]))
	const rec = recorder.state

	useEffect(() => {
		const el = scroller.current
		if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
	}, [messages.length])

	// Esc stops a recording without sending it.
	useEffect(() => {
		if (rec.status !== 'recording') return
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && recorder.cancel()
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [rec.status, recorder])

	const run = async (task: () => Promise<unknown>, failure: string) => {
		if (!user) return false
		setSending(true)
		try {
			await task()
			return true
		} catch (err) {
			console.error(err)
			toast.error(failure)
			return false
		} finally {
			setSending(false)
		}
	}

	const send = async (e?: React.FormEvent) => {
		e?.preventDefault()
		if (!user || !body.trim()) return
		if (await run(() => sendMessage(night.id, user, profile, body), 'Couldn’t send that message. Try again.'))
			setBody('')
	}
	const sendStickerMsg = (s: StickerMedia) =>
		user && run(() => sendSticker(night.id, user, profile, s), 'Couldn’t send that sticker. Try again.')
	const sendGifMsg = (g: GifMedia) =>
		user && run(() => sendGif(night.id, user, profile, g), 'Couldn’t send that GIF. Try again.')
	const sendVoice = async () => {
		if (!user || rec.status !== 'review') return
		if (
			await run(
				() => sendVoiceNote(night.id, user, profile, rec.recording),
				'Couldn’t send that voice note. Try again.',
			)
		)
			recorder.discard()
	}
	const busy = sending || rec.status === 'starting'

	return (
		<Card className={cn('flex flex-col gap-0', className)}>
			<CardHeader className="pb-3">
				<CardTitle className="font-display text-3xl">Chat</CardTitle>
			</CardHeader>
			<CardContent className="flex flex-1 flex-col">
				<div ref={scroller} className="min-h-40 flex-1 overflow-y-auto pr-1" style={{ maxHeight }} aria-live="polite">
					{messages.length === 0 ? (
						<p className="text-sm text-muted-foreground">No messages yet. Say hello, or make the case for your pick.</p>
					) : (
						<ul>
							{messages.map(m => (
								<li key={m.id} className="group flex gap-2.5 py-1.5">
									<UserAvatar name={m.name} photo={m.photo} size="sm" className="mt-0.5" />
									<div className="min-w-0 flex-1">
										<p className="text-xs text-muted-foreground">
											<span className="font-semibold text-foreground">{m.uid === user?.uid ? 'You' : m.name}</span>
											{m.createdAt ? `, ${timeOf(m)}` : ''}
										</p>
										<MessageBody m={m} nightId={night.id} />
									</div>
									{(m.uid === user?.uid || night.hostUid === user?.uid) && (
										<Button
											size="icon-xs"
											variant="ghost"
											className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
											aria-label="Delete message"
											onClick={() =>
												deleteMessage(night.id, m).catch(() => toast.error('Couldn’t delete it. Try again.'))
											}
										>
											<Trash2 />
										</Button>
									)}
								</li>
							))}
						</ul>
					)}
				</div>

				<div className="mt-3">
					{rec.status === 'recording' ? (
						<div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-1" role="status" aria-live="polite">
							<Tooltip>
								<TooltipTrigger asChild>
									<Button size="icon" variant="ghost" aria-label="Cancel recording" onClick={recorder.cancel}>
										<Trash2 />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Cancel (Esc)</TooltipContent>
							</Tooltip>
							<span className="relative flex size-2.5 shrink-0" aria-hidden>
								<span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:animate-none" />
								<span className="relative inline-flex size-2.5 rounded-full bg-primary" />
							</span>
							<span className="text-sm tabular-nums" aria-label={`Recording, ${formatDuration(recorder.elapsed)}`}>
								{formatDuration(recorder.elapsed)}
								<span className="text-xs text-muted-foreground"> / {formatDuration(VOICE_MAX_SECONDS)}</span>
							</span>
							<LevelMeter level={recorder.level} />
							<span className="flex-1 truncate text-xs text-muted-foreground">Recording…</span>
							<Button size="icon" aria-label="Stop recording" onClick={recorder.stop}>
								<Square className="fill-current" />
							</Button>
						</div>
					) : rec.status === 'review' ? (
						<div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-1">
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										size="icon"
										variant="ghost"
										aria-label="Discard voice note"
										onClick={recorder.discard}
										disabled={sending}
									>
										<Trash2 />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Discard</TooltipContent>
							</Tooltip>
							<VoicePlayer
								key={rec.recording.duration}
								className="w-auto flex-1"
								duration={rec.recording.duration}
								wave={rec.recording.wave}
								load={async () => rec.recording.blob}
							/>
							<Button size="icon" aria-label="Send voice note" disabled={sending} onClick={sendVoice}>
								{sending ? <Spinner /> : <SendHorizontal />}
							</Button>
						</div>
					) : (
						<form onSubmit={send} className="flex items-end gap-1">
							<StickerPicker onPick={sendStickerMsg} disabled={busy} />
							<GifPicker onPick={sendGifMsg} disabled={busy} />
							<Textarea
								className="max-h-32 min-h-9 flex-1 resize-none py-2"
								rows={1}
								maxLength={MESSAGE_MAX}
								placeholder="Write a message"
								aria-label="Message"
								value={body}
								onChange={e => setBody(e.target.value)}
								onKeyDown={e => {
									if (e.key === 'Enter' && !e.shiftKey) {
										e.preventDefault()
										send()
									}
								}}
							/>
							{body.trim() || !canRecord ? (
								<Button type="submit" size="icon" aria-label="Send message" disabled={!body.trim() || sending}>
									{sending ? <Spinner /> : <SendHorizontal />}
								</Button>
							) : (
								<Tooltip>
									<TooltipTrigger asChild>
										<Button
											type="button"
											size="icon"
											aria-label="Record a voice note"
											disabled={busy}
											onClick={recorder.start}
										>
											{busy ? <Spinner /> : <Mic />}
										</Button>
									</TooltipTrigger>
									<TooltipContent>Record a voice note</TooltipContent>
								</Tooltip>
							)}
						</form>
					)}
				</div>
			</CardContent>
		</Card>
	)
}
