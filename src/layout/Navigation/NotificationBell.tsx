import { useAuth } from '@/features/auth/AuthProvider'
import { clearNotifications, markAllRead, markNotificationRead } from '@/features/notifications/firestore'
import { AppNotification, notificationText } from '@/features/notifications/types'
import { useNotifications } from '@/features/notifications/useNotifications'
import { initialsOf } from '@/features/profile/types'
import { ActionIcon, Avatar, Button, Group, Indicator, Popover, ScrollArea, Stack, Text, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React from 'react'
import toast from 'react-hot-toast'
import { BsBell, BsBellFill } from 'react-icons/bs'

const timeAgo = (date: Date) => {
	const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000)
	if (seconds < 60) return 'just now'
	const units: [number, string][] = [
		[60 * 60 * 24 * 7, 'w'],
		[60 * 60 * 24, 'd'],
		[60 * 60, 'h'],
		[60, 'm'],
	]
	for (const [size, label] of units) if (seconds >= size) return `${Math.floor(seconds / size)}${label}`
	return 'just now'
}

const Item = ({ notification, onOpen }: { notification: AppNotification; onOpen: (n: AppNotification) => void }) => (
	<UnstyledButton
		onClick={() => onOpen(notification)}
		className="w-full rounded-md px-2 py-2 text-left hover:bg-[var(--rr-raised)]"
		style={{ background: notification.read ? undefined : 'rgba(221, 9, 19, 0.08)' }}
	>
		<Group noWrap spacing="sm" align="flex-start">
			<Avatar
				src={notification.actorPhoto || undefined}
				radius="xl"
				size={34}
				imageProps={{ referrerPolicy: 'no-referrer' }}
			>
				{initialsOf(notification.actorName)}
			</Avatar>
			<div className="min-w-0 flex-1">
				<Text size="sm" className="leading-5">
					<Text component="span" fw={600}>
						{notification.actorName}
					</Text>{' '}
					{notificationText(notification.type, notification.subject)}
				</Text>
				{notification.createdAt && (
					<Text size="xs" color="dimmed" mt={2}>
						{timeAgo(notification.createdAt.toDate())}
					</Text>
				)}
			</div>
			{!notification.read && (
				<span className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: 'var(--rr-red)' }} aria-label="Unread" />
			)}
		</Group>
	</UnstyledButton>
)

const NotificationBell = () => {
	const { user } = useAuth()
	const router = useRouter()
	const { items, unread, loading } = useNotifications()
	const [opened, { toggle, close }] = useDisclosure(false)
	if (!user) return null

	const open = (n: AppNotification) => {
		close()
		if (!n.read) markNotificationRead(user.uid, n.id).catch(() => undefined)
		router.push(n.href)
	}

	const label = unread ? `Notifications, ${unread} unread` : 'Notifications'

	return (
		<Popover opened={opened} onChange={value => !value && close()} position="bottom-end" width={360} shadow="lg" withinPortal offset={12}>
			<Popover.Target>
				<Indicator
					disabled={!unread}
					label={unread > 9 ? '9+' : unread}
					size={16}
					offset={4}
					color="red"
					styles={{ indicator: { fontSize: 10, fontWeight: 700 } }}
				>
					<ActionIcon size={36} radius="xl" variant="subtle" aria-label={label} onClick={toggle} sx={{ color: 'var(--rr-text)' }}>
						{opened ? <BsBellFill size={17} /> : <BsBell size={17} />}
					</ActionIcon>
				</Indicator>
			</Popover.Target>
			<Popover.Dropdown p={0} maw="calc(100vw - 24px)">
				<Group position="apart" px="md" py="sm" sx={{ borderBottom: '1px solid var(--rr-line)' }}>
					<Text fw={700}>Notifications</Text>
					{unread > 0 && (
						<Button size="xs" variant="subtle" color="gray" compact onClick={() => markAllRead(user.uid, items).catch(() => toast.error('Could not update notifications. Try again.'))}>
							Mark all as read
						</Button>
					)}
				</Group>
				{loading ? null : items.length ? (
					<ScrollArea.Autosize mah={420}>
						<Stack spacing={2} p={6}>
							{items.map(n => (
								<Item key={n.id} notification={n} onOpen={open} />
							))}
						</Stack>
					</ScrollArea.Autosize>
				) : (
					<Stack spacing={4} align="center" py="xl" px="md" ta="center">
						<BsBell size={22} color="var(--rr-muted)" />
						<Text size="sm" fw={600} mt={6}>
							Nothing new
						</Text>
						<Text size="xs" color="dimmed" maw={260}>
							Likes, replies and collection updates will show up here.
						</Text>
					</Stack>
				)}
				<Group position="apart" px="md" py={8} sx={{ borderTop: '1px solid var(--rr-line)' }}>
					<Link href="/settings#notifications" onClick={close} className="no-underline">
						<Text size="xs" color="dimmed" className="hover:underline">
							Notification settings
						</Text>
					</Link>
					{items.length > 0 && (
						<UnstyledButton onClick={() =>
								clearNotifications(user.uid, items).catch(() => toast.error('Could not clear notifications. Try again.'))
							}>
							<Text size="xs" color="dimmed" className="hover:underline">
								Clear all
							</Text>
						</UnstyledButton>
					)}
				</Group>
			</Popover.Dropdown>
		</Popover>
	)
}

export default NotificationBell
