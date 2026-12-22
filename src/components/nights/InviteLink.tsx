import { useAuth } from '@/features/auth/AuthProvider'
import { Night, createInviteLink, inviteDoc, turnOffInviteLink } from '@/features/nights/firestore'
import { InviteInfo, inviteState, inviteUrl, shareText, whatsappHref } from '@/features/nights/invite'
import { NIGHT_MEMBERS_MAX, formatWhen, phaseOf } from '@/features/nights/logic'
import { ActionIcon, Button, CopyButton, Divider, Group, Menu, Stack, Text, TextInput } from '@mantine/core'
import { Timestamp, onSnapshot } from 'firebase/firestore'
import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCheck2, BsLink45Deg, BsShare, BsThreeDots, BsWhatsapp } from 'react-icons/bs'

/** The night's current invite link, live. undefined while loading. */
const useInvite = (code: string | null) => {
	const [invite, setInvite] = useState<InviteInfo | null | undefined>(code ? undefined : null)
	useEffect(() => {
		if (!code) {
			setInvite(null)
			return
		}
		setInvite(undefined)
		return onSnapshot(
			inviteDoc(code),
			snap => {
				const d = snap.data({ serverTimestamps: 'estimate' })
				setInvite(
					d
						? {
								code,
								nightId: d.nightId,
								title: d.title,
								hostName: d.hostName,
								hostUid: d.hostUid,
								scheduledAt: d.scheduledAt instanceof Timestamp ? d.scheduledAt.toMillis() : null,
								expiresAt: d.expiresAt instanceof Timestamp ? d.expiresAt.toMillis() : 0,
								revoked: !!d.revoked,
						  }
						: null,
				)
			},
			() => setInvite(null),
		)
	}, [code])
	return invite
}

const untilLabel = (ms: number) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

/** "Invite link" under Who's coming: copy it, send it on WhatsApp or the device's share sheet. */
const InviteLink = ({ night, isHost }: { night: Night; isHost: boolean }) => {
	const { user, profile } = useAuth()
	const invite = useInvite(night.inviteCode)
	const [busy, setBusy] = useState(false)
	const [canShare, setCanShare] = useState(false)
	useEffect(() => setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function'), [])

	const ended = phaseOf(night.scheduledAt?.toDate() ?? null) === 'past'
	const full = night.members.length + night.invited.length >= NIGHT_MEMBERS_MAX
	const state = invite ? inviteState(invite, Date.now(), night.inviteCode) : null
	const url = invite && typeof window !== 'undefined' ? inviteUrl(window.location.origin, invite.code) : ''
	const when = night.scheduledAt ? formatWhen(night.scheduledAt.toDate()) : null
	const message = invite ? shareText(invite, url, when) : ''

	const makeLink = async (replacing: boolean) => {
		if (!user) return
		setBusy(true)
		try {
			const code = await createInviteLink(night, user, profile)
			const link = inviteUrl(window.location.origin, code)
			try {
				await navigator.clipboard.writeText(link)
				toast.success(replacing ? 'New link copied. The old one no longer works.' : 'Invite link copied')
			} catch {
				toast.success(replacing ? 'New invite link ready. The old one no longer works.' : 'Invite link ready')
			}
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t make an invite link. Try again.')
		} finally {
			setBusy(false)
		}
	}

	const turnOff = async () => {
		try {
			await turnOffInviteLink(night)
			toast.success('Invite link turned off')
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t turn the link off. Try again.')
		}
	}

	const share = async () => {
		try {
			await navigator.share({ title: night.title, text: message.replace(url, '').trim(), url })
		} catch {
			// Closing the share sheet isn't an error worth showing.
		}
	}

	let body: React.ReactNode
	if (ended) {
		body = (
			<Text size="xs" color="dimmed">
				This movie night has ended, so invite links no longer work.
			</Text>
		)
	} else if (full) {
		body = (
			<Text size="xs" color="dimmed">
				This movie night is full ({NIGHT_MEMBERS_MAX} people), so nobody else can join by link.
			</Text>
		)
	} else if (invite === undefined) {
		body = <div style={{ height: 36 }} />
	} else if (invite && state === 'valid') {
		body = (
			<Stack spacing={8}>
				<Group spacing="xs" noWrap>
					<TextInput
						className="flex-1"
						size="sm"
						readOnly
						value={url}
						aria-label="Invite link"
						onFocus={e => e.currentTarget.select()}
						styles={{ input: { color: 'var(--rr-muted)' } }}
					/>
					<CopyButton value={url} timeout={2000}>
						{({ copied, copy }) => (
							<Button
								size="sm"
								color={copied ? 'gray' : undefined}
								leftIcon={copied ? <BsCheck2 /> : <BsLink45Deg />}
								onClick={() => {
									copy()
									toast.success('Invite link copied')
								}}
							>
								{copied ? 'Copied' : 'Copy invite link'}
							</Button>
						)}
					</CopyButton>
				</Group>
				<Group spacing="xs" position="apart">
					<Group spacing="xs">
						<Button component="a" href={whatsappHref(message)} target="_blank" rel="noopener noreferrer" size="xs" variant="default" leftIcon={<BsWhatsapp />}>
							WhatsApp
						</Button>
						{canShare && (
							<Button size="xs" variant="default" leftIcon={<BsShare />} onClick={share}>
								Share…
							</Button>
						)}
					</Group>
					{isHost && (
						<Menu position="bottom-end" withinPortal>
							<Menu.Target>
								<ActionIcon variant="subtle" aria-label="Invite link options">
									<BsThreeDots />
								</ActionIcon>
							</Menu.Target>
							<Menu.Dropdown>
								<Menu.Item onClick={() => makeLink(true)}>Make a new link</Menu.Item>
								<Menu.Item color="red" onClick={turnOff}>
									Turn off the link
								</Menu.Item>
							</Menu.Dropdown>
						</Menu>
					)}
				</Group>
				<Text size="xs" color="dimmed">
					Anyone with this link can join until {untilLabel(invite.expiresAt)}. Send it on WhatsApp, social media or any chat app.
				</Text>
			</Stack>
		)
	} else if (isHost) {
		body = (
			<Stack spacing={8}>
				<Text size="xs" color="dimmed">
					{state === 'expired'
						? 'The invite link has expired. Make a new one to keep inviting people.'
						: 'Share a link anyone can use to join, on WhatsApp, social media or any chat app.'}
				</Text>
				<Group>
					<Button size="sm" variant="default" leftIcon={<BsLink45Deg />} loading={busy} onClick={() => makeLink(!!night.inviteCode)}>
						{state === 'expired' ? 'Make a new invite link' : 'Create invite link'}
					</Button>
				</Group>
			</Stack>
		)
	} else {
		body = (
			<Text size="xs" color="dimmed">
				No invite link right now. Ask the host for one.
			</Text>
		)
	}

	return (
		<>
			<Divider my="md" color="var(--rr-line)" />
			<Text size="sm" fw={700} mb={8}>
				Invite link
			</Text>
			{body}
		</>
	)
}

export default InviteLink
