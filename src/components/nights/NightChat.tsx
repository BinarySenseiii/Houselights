import { useAuth } from '@/features/auth/AuthProvider'
import { GifMedia, StickerMedia, VOICE_MAX_SECONDS, formatDuration, kindOf } from '@/features/nights/chatMedia'
import { ChatMessage, Night, deleteMessage, loadVoiceNote, sendGif, sendMessage, sendSticker, sendVoiceNote } from '@/features/nights/firestore'
import { MESSAGE_MAX } from '@/features/nights/logic'
import { initialsOf } from '@/features/profile/types'
import { ActionIcon, Avatar, Group, Paper, Text, Textarea, Title, Tooltip } from '@mantine/core'
import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { BsMic, BsSend, BsStopFill, BsTrash3 } from 'react-icons/bs'
import { GifView, StickerView } from './chat/ChatMedia'
import { GifPicker, StickerPicker } from './chat/MediaPickers'
import VoicePlayer from './chat/VoicePlayer'
import { RecorderProblem, recordingSupported, useVoiceRecorder } from './chat/useVoiceRecorder'

const card = { background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }

const RECORDER_PROBLEMS: Record<RecorderProblem, string> = {
	unsupported: 'This browser can’t record voice notes.',
	denied: 'Microphone access is blocked. Allow it from the icon at the left of the address bar, then try again.',
	'no-mic': 'No microphone found. Connect one and try again.',
	'too-short': 'That was too short to send. Record for at least a second.',
	failed: 'Recording stopped unexpectedly. Try again.',
}

const timeOf = (m: ChatMessage) => (m.createdAt ? m.createdAt.toDate().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '')

const MessageBody = ({ m, nightId }: { m: ChatMessage; nightId: string }) => {
	switch (kindOf(m)) {
		case 'sticker':
			return m.sticker ? <StickerView sticker={m.sticker} /> : null
		case 'gif':
			return m.gif ? <GifView gif={m.gif} /> : null
		case 'voice':
			return m.voice ? (
				<div className="mt-1 inline-block max-w-full rounded-xl px-2.5 py-2" style={{ background: 'var(--rr-raised)', border: '1px solid var(--rr-line)' }}>
					<VoicePlayer duration={m.voice.duration} wave={m.voice.wave} load={() => loadVoiceNote(nightId, m.voice!.voiceId)} />
				</div>
			) : null
		default:
			return (
				<Text size="sm" className="whitespace-pre-line break-words">
					{m.body}
				</Text>
			)
	}
}

/** The live level while recording: five bars that rise with your voice. */
const LevelMeter = ({ level }: { level: number }) => (
	<span className="flex h-5 items-end gap-[3px]" aria-hidden>
		{[0.35, 0.7, 1, 0.7, 0.35].map((w, i) => (
			<span key={i} className="block w-[3px] rounded-full bg-red-500 transition-[height] duration-75" style={{ height: `${Math.max(15, Math.min(100, level * w * 140))}%` }} />
		))}
	</span>
)

/** The movie night's chat, shared by the night page and the screening room. */
const NightChat = ({ night, messages, maxHeight = 420 }: { night: Night; messages: ChatMessage[]; maxHeight?: number }) => {
	const { user, profile } = useAuth()
	const [body, setBody] = useState('')
	const [sending, setSending] = useState(false)
	const [canRecord, setCanRecord] = useState(false)
	const end = useRef<HTMLDivElement>(null)
	const recorder = useVoiceRecorder(p => toast.error(RECORDER_PROBLEMS[p]))
	const { state: rec } = recorder

	useEffect(() => setCanRecord(recordingSupported()), [])
	useEffect(() => {
		end.current?.scrollIntoView({ block: 'nearest' })
	}, [messages.length])

	// Esc stops a recording without sending it.
	useEffect(() => {
		if (rec.status !== 'recording') return
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') recorder.cancel()
		}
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
		if (await run(() => sendMessage(night.id, user, profile, body), 'Could not send that message. Try again.')) setBody('')
	}
	const sendStickerMsg = (s: StickerMedia) => user && run(() => sendSticker(night.id, user, profile, s), 'Could not send that sticker. Try again.')
	const sendGifMsg = (g: GifMedia) => user && run(() => sendGif(night.id, user, profile, g), 'Could not send that GIF. Try again.')
	const sendVoice = async () => {
		if (!user || rec.status !== 'review') return
		if (await run(() => sendVoiceNote(night.id, user, profile, rec.recording), 'Could not send that voice note. Try again.')) recorder.discard()
	}

	const busy = sending || rec.status === 'starting'

	return (
		<Paper p="md" radius="md" style={card} className="flex flex-col">
			<Title order={3} mb="xs">
				Chat
			</Title>
			<div className="flex-1 overflow-y-auto pr-1" style={{ maxHeight, minHeight: 160 }} aria-live="polite">
				{messages.length === 0 ? (
					<Text size="sm" color="dimmed">
						No messages yet. Say hello, or argue for your pick.
					</Text>
				) : (
					<ul className="m-0 p-0">
						{messages.map(m => (
							<li key={m.id} className="group flex list-none gap-2.5 py-1.5">
								<Avatar src={m.photo || undefined} radius="xl" size={28} imageProps={{ referrerPolicy: 'no-referrer' }}>
									{initialsOf(m.name)}
								</Avatar>
								<div className="min-w-0 flex-1">
									<Text size="xs" color="dimmed">
										<Text component="span" fw={600} color="var(--rr-text)">
											{m.uid === user?.uid ? 'You' : m.name}
										</Text>
										{m.createdAt ? ` · ${timeOf(m)}` : ''}
									</Text>
									<MessageBody m={m} nightId={night.id} />
								</div>
								{(m.uid === user?.uid || night.hostUid === user?.uid) && (
									<ActionIcon
										variant="subtle"
										size="sm"
										className="opacity-0 focus:opacity-100 group-hover:opacity-100"
										aria-label="Delete message"
										onClick={() => deleteMessage(night.id, m).catch(() => toast.error('Could not delete it. Try again.'))}
									>
										<BsTrash3 size={12} />
									</ActionIcon>
								)}
							</li>
						))}
					</ul>
				)}
				<div ref={end} />
			</div>

			<div className="mt-3">
				{rec.status === 'recording' ? (
					<Group spacing="xs" noWrap className="rounded-lg px-1 py-1" style={{ background: 'var(--rr-raised)', border: '1px solid var(--rr-line)' }} role="status" aria-live="polite">
						<Tooltip label="Cancel (Esc)" withinPortal>
							<ActionIcon size={36} variant="subtle" aria-label="Cancel recording" onClick={recorder.cancel}>
								<BsTrash3 size={15} />
							</ActionIcon>
						</Tooltip>
						<span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden>
							<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60 motion-reduce:animate-none" />
							<span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
						</span>
						<Text size="sm" className="tabular-nums" aria-label={`Recording, ${formatDuration(recorder.elapsed)}`}>
							{formatDuration(recorder.elapsed)}
							<Text component="span" color="dimmed" size="xs">
								{' '}
								/ {formatDuration(VOICE_MAX_SECONDS)}
							</Text>
						</Text>
						<LevelMeter level={recorder.level} />
						<Text size="xs" color="dimmed" className="flex-1 truncate">
							Recording…
						</Text>
						<ActionIcon size={36} variant="filled" color="red" aria-label="Stop recording" onClick={recorder.stop}>
							<BsStopFill size={16} />
						</ActionIcon>
					</Group>
				) : rec.status === 'review' ? (
					<Group spacing="xs" noWrap className="rounded-lg px-1 py-1" style={{ background: 'var(--rr-raised)', border: '1px solid var(--rr-line)' }}>
						<Tooltip label="Discard" withinPortal>
							<ActionIcon size={36} variant="subtle" aria-label="Discard voice note" onClick={recorder.discard} disabled={sending}>
								<BsTrash3 size={15} />
							</ActionIcon>
						</Tooltip>
						<div className="min-w-0 flex-1">
							<VoicePlayer key={rec.recording.duration} compact duration={rec.recording.duration} wave={rec.recording.wave} load={async () => rec.recording.blob} />
						</div>
						<ActionIcon size={36} variant="filled" color="red" aria-label="Send voice note" loading={sending} onClick={sendVoice}>
							<BsSend size={14} />
						</ActionIcon>
					</Group>
				) : (
					<form onSubmit={send}>
						<Group spacing={4} align="flex-end" noWrap>
							<StickerPicker onPick={sendStickerMsg} disabled={busy} />
							<GifPicker onPick={sendGifMsg} disabled={busy} />
							<Textarea
								className="min-w-0 flex-1"
								autosize
								minRows={1}
								maxRows={4}
								maxLength={MESSAGE_MAX}
								placeholder="Write a message"
								aria-label="Message"
								value={body}
								onChange={e => setBody(e.currentTarget.value)}
								onKeyDown={e => {
									if (e.key === 'Enter' && !e.shiftKey) {
										e.preventDefault()
										send()
									}
								}}
							/>
							{body.trim() || !canRecord ? (
								<ActionIcon type="submit" size={36} variant="filled" color="red" aria-label="Send message" loading={sending} disabled={!body.trim()}>
									<BsSend size={14} />
								</ActionIcon>
							) : (
								<Tooltip label="Record a voice note" withinPortal openDelay={400}>
									<ActionIcon size={36} variant="filled" color="red" aria-label="Record a voice note" loading={busy} onClick={recorder.start}>
										<BsMic size={16} />
									</ActionIcon>
								</Tooltip>
							)}
						</Group>
					</form>
				)}
			</div>
		</Paper>
	)
}

export default NightChat
