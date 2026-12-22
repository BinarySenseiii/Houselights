'use client'

import { Check, Ellipsis, Link2, Share2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth/auth-provider'
import { inviteState, inviteUrl, shareText, whatsappHref } from '@/features/movie-night/invite'
import { NIGHT_MEMBERS_MAX, formatWhen, phaseOf } from '@/features/movie-night/logic'
import { createInviteLink, turnOffInviteLink, type Night } from '@/features/movie-night/night-repository'
import { useInvite } from '@/features/movie-night/use-invite'
import { useClientValue } from '@/hooks/use-client-value'
import { useNow } from '@/hooks/use-now'

function WhatsAppMark() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">
			<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.8 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3.1s.8-2.2 1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 .9c.3.2.5.2.6.3.1.2.1.8-.1 1.5Z" />
		</svg>
	)
}

const untilLabel = (ms: number) =>
	new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

const canWebShare = () => typeof navigator.share === 'function'

/** The night's shareable link: copy it, send it on WhatsApp or the device's share sheet. Hosts can replace or turn it off. */
export function InviteLinkPanel({ night, isHost }: { night: Night; isHost: boolean }) {
	const { user, profile } = useAuth()
	const invite = useInvite(night.inviteCode)
	const [busy, setBusy] = useState(false)
	const [copied, setCopied] = useState(false)
	const canShare = useClientValue(canWebShare, false)
	const now = useNow()

	const ended = phaseOf(night.scheduledAt?.toDate() ?? null) === 'past'
	const full = night.members.length + night.invited.length >= NIGHT_MEMBERS_MAX
	const state = invite && now ? inviteState(invite, now, night.inviteCode) : null
	const url = invite && typeof window !== 'undefined' ? inviteUrl(window.location.origin, invite.code) : ''
	const when = night.scheduledAt ? formatWhen(night.scheduledAt.toDate()) : null
	const message = invite ? shareText(invite, url, when) : ''

	const copy = async (value: string, note = 'Invite link copied') => {
		try {
			await navigator.clipboard.writeText(value)
			setCopied(true)
			window.setTimeout(() => setCopied(false), 2000)
			toast.success(note)
		} catch {
			toast.error('Couldn’t copy. Select the link and copy it yourself.')
		}
	}

	const makeLink = async (replacing: boolean) => {
		if (!user) return
		setBusy(true)
		try {
			const code = await createInviteLink(night, user, profile)
			await copy(
				inviteUrl(window.location.origin, code),
				replacing ? 'New link copied. The old one no longer works.' : 'Invite link copied',
			)
		} catch (err) {
			console.error(err)
			toast.error('Couldn’t make an invite link. Try again.')
		} finally {
			setBusy(false)
		}
	}

	let body: ReactNode
	if (ended)
		body = <p className="text-sm text-muted-foreground">This movie night has ended, so invite links no longer work.</p>
	else if (full)
		body = (
			<p className="text-sm text-muted-foreground">
				This movie night is full ({NIGHT_MEMBERS_MAX} people), so nobody else can join by link.
			</p>
		)
	else if (invite === undefined || (invite && !now)) body = <div className="h-9" />
	else if (invite && state === 'valid')
		body = (
			<div className="space-y-3">
				<div className="flex gap-2">
					<Input
						readOnly
						value={url}
						aria-label="Invite link"
						onFocus={e => e.currentTarget.select()}
						className="text-muted-foreground"
					/>
					<Button onClick={() => copy(url)}>
						{copied ? <Check /> : <Link2 />}
						{copied ? 'Copied' : 'Copy'}
					</Button>
				</div>
				<div className="flex items-center justify-between gap-2">
					<div className="flex gap-2">
						<Button size="sm" variant="outline" asChild>
							<a href={whatsappHref(message)} target="_blank" rel="noopener noreferrer">
								<WhatsAppMark /> WhatsApp
							</a>
						</Button>
						{canShare && (
							<Button
								size="sm"
								variant="outline"
								onClick={() =>
									navigator
										.share({ title: night.title, text: message.replace(url, '').trim(), url })
										.catch(() => undefined)
								}
							>
								<Share2 /> Share
							</Button>
						)}
					</div>
					{isHost && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button size="icon-sm" variant="ghost" aria-label="Invite link options">
									<Ellipsis />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem onSelect={() => makeLink(true)}>Make a new link</DropdownMenuItem>
								<DropdownMenuItem
									variant="destructive"
									onSelect={() =>
										turnOffInviteLink(night)
											.then(() => toast.success('Invite link turned off'))
											.catch(() => toast.error('Couldn’t turn the link off. Try again.'))
									}
								>
									Turn off the link
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</div>
				<p className="text-xs text-muted-foreground">
					Anyone with this link can join until {untilLabel(invite.expiresAt)}.
				</p>
			</div>
		)
	else if (isHost)
		body = (
			<div className="space-y-3">
				<p className="text-sm text-muted-foreground">
					{state === 'expired'
						? 'The invite link has expired. Make a new one to keep inviting people.'
						: 'One link anyone can use to join, for WhatsApp or any chat.'}
				</p>
				<Button variant="outline" disabled={busy} onClick={() => makeLink(!!night.inviteCode)}>
					{busy ? <Spinner /> : <Link2 />}
					{state === 'expired' ? 'Make a new invite link' : 'Create invite link'}
				</Button>
			</div>
		)
	else body = <p className="text-sm text-muted-foreground">No invite link right now. Ask the host for one.</p>

	return (
		<div className="border-t pt-5">
			<p className="mb-3 text-sm font-semibold">Invite link</p>
			{body}
		</div>
	)
}
