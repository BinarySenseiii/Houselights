'use client'

import { CalendarDays, Ellipsis, LogOut, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePageTransition } from '@/components/layout/page-transition'
import { NightFormDialog } from '@/components/movie-night/night-form-dialog'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/features/auth/auth-provider'
import { formatWhen } from '@/features/movie-night/logic'
import { deleteNight, leaveNight, type Night } from '@/features/movie-night/night-repository'

/** The night's name, date and host, with the host's edit and delete, or a guest's leave. */
export function NightHeader({
	night,
	isHost,
	isMember,
	onDeparting,
}: {
	night: Night
	isHost: boolean
	isMember: boolean
	onDeparting: (v: boolean) => void
}) {
	const { user } = useAuth()
	const { navigate } = usePageTransition()
	const [editing, setEditing] = useState(false)
	const [confirm, setConfirm] = useState<'delete' | 'leave' | null>(null)
	const [working, setWorking] = useState(false)
	const when = night.scheduledAt?.toDate() ?? null

	const remove = async () => {
		setWorking(true)
		onDeparting(true)
		try {
			await deleteNight(night.id, night.inviteCode)
			toast.success('Movie night deleted')
			navigate('/nights', { replace: true })
		} catch (err) {
			console.error(err)
			onDeparting(false)
			toast.error('Couldn’t delete the movie night. Try again.')
		} finally {
			setWorking(false)
			setConfirm(null)
		}
	}

	const leave = async () => {
		if (!user) return
		setWorking(true)
		onDeparting(true)
		try {
			await leaveNight(night.id, user.uid)
			toast.success('You left the movie night')
			navigate('/nights', { replace: true })
		} catch (err) {
			console.error(err)
			onDeparting(false)
			toast.error('Couldn’t leave. Try again.')
		} finally {
			setWorking(false)
			setConfirm(null)
		}
	}

	return (
		<header className="flex flex-wrap items-start justify-between gap-4">
			<div className="min-w-0">
				<h1 className="text-5xl leading-[0.9] break-words sm:text-7xl">{night.title}</h1>
				<p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
					<span className="inline-flex items-center gap-1.5">
						<CalendarDays className="size-4" aria-hidden />
						{when ? formatWhen(when) : 'No date yet'}
					</span>
					<span>Hosted by {isHost ? 'you' : night.hostName}</span>
				</p>
				{night.description && <p className="mt-4 max-w-2xl leading-7 whitespace-pre-line">{night.description}</p>}
			</div>
			{isMember && (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="outline" size="icon" aria-label="Movie night options">
							<Ellipsis />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						{isHost ? (
							<>
								<DropdownMenuItem onSelect={() => setEditing(true)}>
									<Pencil /> Edit name, date and note
								</DropdownMenuItem>
								<DropdownMenuSeparator />
								<DropdownMenuItem variant="destructive" onSelect={() => setConfirm('delete')}>
									<Trash2 /> Delete movie night
								</DropdownMenuItem>
							</>
						) : (
							<DropdownMenuItem variant="destructive" onSelect={() => setConfirm('leave')}>
								<LogOut /> Leave movie night
							</DropdownMenuItem>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
			{isHost && <NightFormDialog open={editing} onOpenChange={setEditing} night={night} />}
			<AlertDialog open={!!confirm} onOpenChange={open => !working && !open && setConfirm(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirm === 'delete' ? 'Delete this movie night?' : 'Leave this movie night?'}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirm === 'delete'
								? `“${night.title}” will be deleted for everyone, with its shortlist, votes, chat and screening room. This can’t be undone.`
								: 'You’ll lose access to its shortlist, chat and screening room. The host can invite you again.'}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={working}>{confirm === 'delete' ? 'Keep it' : 'Stay'}</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-white hover:bg-destructive/90"
							disabled={working}
							onClick={e => {
								e.preventDefault()
								if (confirm === 'delete') remove()
								else leave()
							}}
						>
							{confirm === 'delete' ? 'Delete movie night' : 'Leave'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</header>
	)
}
