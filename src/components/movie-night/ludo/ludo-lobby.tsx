'use client'

import { Check, Copy, Crown, LogOut, Play, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { UserAvatar } from '@/components/user/user-avatar'
import { colorsFor } from '@/features/ludo/board'
import { SEAT_CHOICES, TURN_CHOICES, type LudoAction, type LudoSettings, type LudoTable } from '@/features/ludo/engine'
import { cn } from '@/lib/utils'
import { ColorMark, SWATCH } from './palette'

const RULES: { key: 'threeSixes' | 'captureBonus' | 'homeBonus'; label: string; help: string }[] = [
	{ key: 'threeSixes', label: 'Three 6s in a row lose the turn', help: 'Stops anyone rolling forever.' },
	{ key: 'captureBonus', label: 'Capturing earns another roll', help: 'Send someone home, roll again.' },
	{ key: 'homeBonus', label: 'Reaching home earns another roll', help: 'Bring a piece home, roll again.' },
]

export function LudoLobby({
	table,
	me,
	pending,
	act,
	invite,
	compact,
}: {
	table: LudoTable
	me: string | null
	pending: LudoAction['type'] | null
	act: (action: LudoAction) => void
	invite: { path: string; open: boolean }
	compact: boolean
}) {
	const seated = table.seats.some(s => s.uid === me)
	const isHost = table.hostUid === me
	const mine = table.seats.find(s => s.uid === me)
	const open = table.settings.seats - table.seats.length
	const palette = colorsFor(Math.max(2, table.seats.length))
	const waiting = table.seats.filter(s => s.uid !== table.hostUid && !s.ready)
	const canStart = isHost && table.seats.length >= 2 && waiting.length === 0
	const busy = (type: LudoAction['type']) => pending === type
	const change = (settings: Partial<LudoSettings>) => act({ type: 'settings', settings })

	const copyInvite = async () => {
		try {
			await navigator.clipboard.writeText(new URL(invite.path, window.location.origin).toString())
			toast.success(
				invite.open ? 'Invite link copied' : 'Link copied. Only people already in this movie night can open it.',
			)
		} catch {
			toast.error('Couldn’t copy the link. Select it and copy it yourself.')
		}
	}

	const startHint = !isHost
		? `Waiting for ${table.seats.find(s => s.uid === table.hostUid)?.name ?? 'the host'} to start.`
		: table.seats.length < 2
			? 'You need at least one more player.'
			: waiting.length
				? `Waiting for ${waiting.map(s => s.name).join(', ')} to be ready.`
				: 'Everyone’s ready.'

	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="text-sm text-muted-foreground" aria-live="polite">
					{table.seats.length === 0
						? 'The table is empty. Take a seat to get a game going.'
						: open > 0
							? `${open} ${open === 1 ? 'seat' : 'seats'} open. ${startHint}`
							: `Table full. ${startHint}`}
				</p>
				<Button size="sm" variant="outline" onClick={copyInvite}>
					<Copy /> {invite.open ? 'Copy invite link' : 'Copy link to this table'}
				</Button>
			</div>

			<ul className={cn('grid gap-3', compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4')} aria-label="Seats">
				{Array.from({ length: table.settings.seats }, (_, i) => {
					const seat = table.seats[i]
					if (!seat)
						return (
							<li
								key={`open-${i}`}
								className="flex min-h-32 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-white/15 p-3 text-center text-sm text-muted-foreground"
							>
								<UserPlus className="size-5 opacity-60" aria-hidden />
								Open seat
							</li>
						)
					const color = palette[i]
					const host = seat.uid === table.hostUid
					return (
						<li
							key={seat.uid}
							className="relative flex min-h-32 animate-[ludo-pop_0.25s_ease-out] flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center"
							style={{ boxShadow: `inset 0 3px 0 ${SWATCH[color].fill}` }}
						>
							<div className="relative">
								<UserAvatar name={seat.name} photo={seat.photo} size="lg" />
								<ColorMark color={color} className="absolute -right-1 -bottom-1 size-5 drop-shadow" />
							</div>
							<p className="flex max-w-full items-center gap-1 truncate text-sm font-semibold">
								<span className="truncate">{seat.uid === me ? 'You' : seat.name}</span>
								{host && <Crown className="size-3.5 shrink-0 text-bulb" aria-label="Table host" />}
							</p>
							{host ? (
								<Badge variant="outline" className="border-bulb/40 text-bulb">
									Host
								</Badge>
							) : seat.ready ? (
								<Badge className="bg-emerald-600 text-white">
									<Check /> Ready
								</Badge>
							) : (
								<Badge variant="outline">Not ready</Badge>
							)}
						</li>
					)
				})}
			</ul>
			<p className="text-xs text-muted-foreground">
				Colours are set when the game starts. In a two-player game you sit opposite each other.
			</p>

			<div className="flex flex-wrap gap-2">
				{!seated ? (
					<Button size="lg" disabled={open <= 0 || !!pending} onClick={() => act({ type: 'join' })}>
						{busy('join') ? <Spinner /> : <UserPlus />} {open <= 0 ? 'Table full' : 'Take a seat'}
					</Button>
				) : (
					<>
						{isHost ? (
							<Button size="lg" disabled={!canStart || !!pending} onClick={() => act({ type: 'start' })}>
								{busy('start') ? <Spinner /> : <Play className="fill-current" />} Start the game
							</Button>
						) : (
							<Button
								size="lg"
								variant={mine?.ready ? 'secondary' : 'default'}
								disabled={!!pending}
								onClick={() => act({ type: 'ready', ready: !mine?.ready })}
							>
								{busy('ready') ? <Spinner /> : <Check />} {mine?.ready ? 'Ready! (tap to undo)' : 'I’m ready'}
							</Button>
						)}
						<Button size="lg" variant="ghost" disabled={!!pending} onClick={() => act({ type: 'leave' })}>
							<LogOut /> Leave seat
						</Button>
					</>
				)}
			</div>

			<section aria-labelledby="ludo-settings" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
				<h3 id="ludo-settings" className="font-sans text-sm font-semibold">
					Table settings{' '}
					<span className="font-normal text-muted-foreground">
						{isHost ? '(you can change these until the game starts)' : '(set by the host)'}
					</span>
				</h3>
				<div className="mt-3 grid gap-4 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label id="seats-label">Players</Label>
						<ToggleGroup
							type="single"
							variant="outline"
							aria-labelledby="seats-label"
							value={String(table.settings.seats)}
							onValueChange={v => v && change({ seats: Number(v) as LudoSettings['seats'] })}
							disabled={!isHost || !!pending}
						>
							{SEAT_CHOICES.map(n => (
								<ToggleGroupItem
									key={n}
									value={String(n)}
									disabled={n < table.seats.length}
									aria-label={`${n} players`}
								>
									{n}
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</div>
					<div className="space-y-1.5">
						<Label id="timer-label">Time per turn</Label>
						<ToggleGroup
							type="single"
							variant="outline"
							aria-labelledby="timer-label"
							value={String(table.settings.turnSeconds)}
							onValueChange={v => v && change({ turnSeconds: Number(v) as LudoSettings['turnSeconds'] })}
							disabled={!isHost || !!pending}
						>
							{TURN_CHOICES.map(n => (
								<ToggleGroupItem key={n} value={String(n)} aria-label={`${n} seconds`}>
									{n}s
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</div>
				</div>
				<ul className="mt-4 space-y-3">
					{RULES.map(rule => (
						<li key={rule.key} className="flex items-start justify-between gap-3">
							<div>
								<Label htmlFor={`rule-${rule.key}`}>{rule.label}</Label>
								<p className="text-xs text-muted-foreground">{rule.help}</p>
							</div>
							<Switch
								id={`rule-${rule.key}`}
								checked={table.settings[rule.key]}
								disabled={!isHost || !!pending}
								onCheckedChange={v => change({ [rule.key]: v })}
							/>
						</li>
					))}
				</ul>
				<p className="mt-3 text-xs text-muted-foreground">
					Always on: a 6 to leave base, a 6 earns another roll, exact rolls to reach home, and no captures on stars or
					start squares. Miss three turns in a row and you leave the table.
				</p>
			</section>
		</div>
	)
}
