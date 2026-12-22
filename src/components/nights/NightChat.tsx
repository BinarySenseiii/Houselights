import { useAuth } from '@/features/auth/AuthProvider'
import { ChatMessage, Night, deleteMessage, sendMessage } from '@/features/nights/firestore'
import { MESSAGE_MAX } from '@/features/nights/logic'
import { initialsOf } from '@/features/profile/types'
import { ActionIcon, Avatar, Group, Paper, Text, Textarea, Title } from '@mantine/core'
import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { BsSend, BsTrash3 } from 'react-icons/bs'

const card = { background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }

/** The movie night's chat, shared by the night page and the screening room. */
const NightChat = ({ night, messages, maxHeight = 420 }: { night: Night; messages: ChatMessage[]; maxHeight?: number }) => {
	const { user, profile } = useAuth()
	const [body, setBody] = useState('')
	const [sending, setSending] = useState(false)
	const end = useRef<HTMLDivElement>(null)

	useEffect(() => {
		end.current?.scrollIntoView({ block: 'nearest' })
	}, [messages.length])

	const send = async (e?: React.FormEvent) => {
		e?.preventDefault()
		if (!user || !body.trim()) return
		setSending(true)
		try {
			await sendMessage(night.id, user, profile, body)
			setBody('')
		} catch (err) {
			console.error(err)
			toast.error('Could not send that message. Try again.')
		} finally {
			setSending(false)
		}
	}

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
							<li key={m.id} className="list-none flex gap-2.5 py-1.5 group">
								<Avatar src={m.photo || undefined} radius="xl" size={28} imageProps={{ referrerPolicy: 'no-referrer' }}>
									{initialsOf(m.name)}
								</Avatar>
								<div className="min-w-0 flex-1">
									<Text size="xs" color="dimmed">
										<Text component="span" fw={600} color="var(--rr-text)">
											{m.uid === user?.uid ? 'You' : m.name}
										</Text>
										{m.createdAt ? ` · ${m.createdAt.toDate().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}
									</Text>
									<Text size="sm" className="whitespace-pre-line break-words">
										{m.body}
									</Text>
								</div>
								{(m.uid === user?.uid || night.hostUid === user?.uid) && (
									<ActionIcon
										variant="subtle"
										size="sm"
										className="opacity-0 group-hover:opacity-100 focus:opacity-100"
										aria-label="Delete message"
										onClick={() => deleteMessage(night.id, m.id).catch(() => toast.error('Could not delete it. Try again.'))}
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
			<form onSubmit={send} className="mt-3">
				<Group spacing="xs" align="flex-end" noWrap>
					<Textarea
						className="flex-1"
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
					<ActionIcon type="submit" size={36} variant="filled" color="red" aria-label="Send message" loading={sending} disabled={!body.trim()}>
						<BsSend size={14} />
					</ActionIcon>
				</Group>
			</form>
		</Paper>
	)
}

export default NightChat
