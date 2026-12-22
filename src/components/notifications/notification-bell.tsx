'use client'

import { formatDistanceToNowStrict } from 'date-fns'
import { Bell, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { usePageTransition } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAuth } from '@/features/auth/auth-provider'
import { isNightNotification, notificationText, type AppNotification } from '@/features/notifications/notification'
import { markAllRead, markNotificationRead } from '@/features/notifications/notification-repository'
import { useNotifications } from '@/features/notifications/use-notifications'
import { cn } from '@/lib/utils'

/** Invitations, picks and joins for your movie nights. */
export function NotificationBell() {
	const { user } = useAuth()
	const { items } = useNotifications()
	const { navigate } = usePageTransition()
	const [open, setOpen] = useState(false)
	const nights = items.filter(isNightNotification)
	const unread = nights.filter(n => !n.read).length
	if (!user) return null

	const openOne = (n: AppNotification) => {
		setOpen(false)
		if (!n.read) markNotificationRead(user.uid, n.id).catch(() => undefined)
		if (n.href.startsWith('/')) navigate(n.href)
	}

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="relative"
					aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
				>
					<Bell />
					{unread > 0 && (
						<span className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground">
							{unread > 9 ? '9+' : unread}
						</span>
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
				<div className="flex items-center justify-between border-b px-4 py-3">
					<p className="font-display text-lg font-bold">Notifications</p>
					{unread > 0 && (
						<Button variant="ghost" size="xs" onClick={() => markAllRead(user.uid, nights).catch(() => undefined)}>
							<CheckCheck /> Mark all read
						</Button>
					)}
				</div>
				{nights.length === 0 ? (
					<p className="px-4 py-8 text-center text-sm text-muted-foreground">
						Nothing yet. Invitations and picks for your movie nights land here.
					</p>
				) : (
					<ScrollArea className="max-h-96">
						<ul className="py-1">
							{nights.map(n => (
								<li key={n.id}>
									<button
										type="button"
										onClick={() => openOne(n)}
										className={cn(
											'flex w-full gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent',
											!n.read && 'bg-primary/5',
										)}
									>
										<UserAvatar name={n.actorName} photo={n.actorPhoto} size="sm" className="mt-0.5" />
										<span className="min-w-0 flex-1 text-sm">
											<span className="font-semibold">{n.actorName}</span> {notificationText(n.type, n.subject)}
											{n.createdAt && (
												<span className="mt-0.5 block text-xs text-muted-foreground">
													{formatDistanceToNowStrict(n.createdAt.toDate(), { addSuffix: true })}
												</span>
											)}
										</span>
										{!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
									</button>
								</li>
							))}
						</ul>
					</ScrollArea>
				)}
			</PopoverContent>
		</Popover>
	)
}
