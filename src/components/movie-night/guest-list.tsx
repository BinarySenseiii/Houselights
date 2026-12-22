'use client'

import { UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { InviteLinkPanel } from '@/components/movie-night/invite-link-panel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAuth } from '@/features/auth/auth-provider'
import { type Night } from '@/features/movie-night/night-repository'
import { useProfiles } from '@/features/movie-night/use-nights'
import { can, roleIn, type NightRole } from '@/features/movie-night/night-roles'
import { useNightActions } from '@/features/movie-night/use-night-actions'

export function GuestList({ night, role }: { night: Night; role: NightRole }) {
	const { user } = useAuth()
	const actions = useNightActions(night)
	const people = useProfiles([...night.members, ...night.invited])
	const [username, setUsername] = useState('')
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	const invite = async (e: React.FormEvent) => {
		e.preventDefault()
		if (!actions || !username.trim()) return
		setBusy(true)
		try {
			const result = await actions.guests.invite(username.trim().toLowerCase())
			if (!result.ok) setError(result.error)
			else {
				setUsername('')
				toast.success('Invitation sent')
			}
		} catch (err) {
			console.error(err)
			setError('Couldn’t send the invitation. Try again.')
		} finally {
			setBusy(false)
		}
	}

	const row = (uid: string, pending: boolean) => {
		const p = people.get(uid)
		const name = p?.displayName ?? (roleIn(night, uid) === 'host' ? night.hostName : 'Guest')
		return (
			<li key={uid} className="flex items-center gap-3 py-2">
				<UserAvatar name={name} photo={p?.photoURL} />
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-medium">{uid === user?.uid ? `${name} (you)` : name}</p>
					<p className="truncate text-xs text-muted-foreground">
						{p?.username ? `@${p.username}` : pending ? 'Invited' : 'Going'}
					</p>
				</div>
				{roleIn(night, uid) === 'host' ? (
					<Badge variant="secondary">Host</Badge>
				) : pending ? (
					<Badge variant="outline">Invited</Badge>
				) : null}
				{can(role, 'manage-guests') && roleIn(night, uid) !== 'host' && (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon-sm"
								variant="ghost"
								aria-label={pending ? `Cancel ${name}’s invitation` : `Remove ${name}`}
								onClick={() =>
									(pending ? actions?.guests.cancel(uid) : actions?.guests.remove(uid))?.catch(() =>
										toast.error('Couldn’t update. Try again.'),
									)
								}
							>
								<X />
							</Button>
						</TooltipTrigger>
						<TooltipContent>{pending ? 'Cancel invitation' : 'Remove from the night'}</TooltipContent>
					</Tooltip>
				)}
			</li>
		)
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className="font-display text-3xl">Who’s coming</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<ul className="-mt-2 divide-y">
					{night.members.map(uid => row(uid, false))}
					{night.invited.map(uid => row(uid, true))}
				</ul>
				{can(role, 'manage-guests') && (
					<form onSubmit={invite} className="mt-4">
						<Field data-invalid={!!error}>
							<div className="flex gap-2">
								<InputGroup>
									<InputGroupAddon>@</InputGroupAddon>
									<InputGroupInput
										value={username}
										onChange={e => {
											setUsername(e.target.value)
											setError(null)
										}}
										placeholder="username"
										aria-label="Invite by username"
										autoCapitalize="none"
										spellCheck={false}
										aria-invalid={!!error}
									/>
								</InputGroup>
								<Button type="submit" variant="outline" disabled={busy || !username.trim()}>
									{busy ? <Spinner /> : <UserPlus />} Invite
								</Button>
							</div>
							<FieldError>{error}</FieldError>
						</Field>
					</form>
				)}
				<InviteLinkPanel night={night} role={role} />
			</CardContent>
		</Card>
	)
}
