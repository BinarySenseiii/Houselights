import { useAuth } from '@/features/auth/AuthProvider'
import { initialsOf } from '@/features/profile/types'
import { Avatar, Button, Group, Loader, Menu, Stack, Text, UnstyledButton } from '@mantine/core'
import Link from 'next/link'
import React from 'react'
import { BsShieldCheck } from 'react-icons/bs'
import { useIsModerator } from '@/features/moderation/useModerator'
import { BsAward, BsBarChart, BsCalendar2Event, BsBoxArrowRight, BsCollection, BsCollectionPlay, BsGear, BsGrid1X2, BsPersonCircle } from 'react-icons/bs'

const UserMenu = ({ fullWidth = false }: { fullWidth?: boolean }) => {
	const { user, profile, loading, signIn, signOut } = useAuth()
	const isModerator = useIsModerator()

	if (loading) return <Loader size="sm" color="gray" aria-label="Checking sign-in" />

	if (!user) {
		return (
			<Button size="xs" onClick={signIn} fullWidth={fullWidth}>
				Sign in
			</Button>
		)
	}

	const name = profile?.displayName || user.displayName || 'Your account'
	const photo = profile?.photoURL || user.photoURL || undefined

	return (
		<Menu position="bottom-end" withinPortal width={230} shadow="lg" offset={10}>
			<Menu.Target>
				<UnstyledButton aria-label="Open account menu" className="rounded-full">
					<Group spacing={8} noWrap>
						<Avatar src={photo} radius="xl" size={34} alt="" imageProps={{ referrerPolicy: 'no-referrer' }}>
							{initialsOf(name)}
						</Avatar>
						{fullWidth && (
							<Text size="sm" fw={600}>
								{name}
							</Text>
						)}
					</Group>
				</UnstyledButton>
			</Menu.Target>
			<Menu.Dropdown>
				<Stack spacing={0} px="sm" py={8}>
					<Text size="sm" fw={600} lineClamp={1}>
						{name}
					</Text>
					<Text size="xs" color="dimmed" lineClamp={1}>
						{profile?.username ? `@${profile.username}` : user.email}
					</Text>
				</Stack>
				<Menu.Divider />
				<Menu.Item component={Link} href="/dashboard" icon={<BsGrid1X2 size={14} />}>
					Dashboard
				</Menu.Item>
				<Menu.Item component={Link} href="/library" icon={<BsCollectionPlay size={14} />}>
					Library
				</Menu.Item>
				<Menu.Item component={Link} href="/collections" icon={<BsCollection size={14} />}>
					Collections
				</Menu.Item>
				<Menu.Item component={Link} href="/stats" icon={<BsBarChart size={14} />}>
					Stats
				</Menu.Item>
				<Menu.Item component={Link} href="/nights" icon={<BsCalendar2Event size={14} />}>
					Movie nights
				</Menu.Item>
				<Menu.Item component={Link} href="/achievements" icon={<BsAward size={14} />}>
					Achievements
				</Menu.Item>
				<Menu.Item
					component={Link}
					href={profile?.username ? `/u/${profile.username}` : '/settings#username'}
					icon={<BsPersonCircle size={14} />}
				>
					{profile?.username ? 'Profile' : 'Choose a username'}
				</Menu.Item>
				<Menu.Item component={Link} href="/settings" icon={<BsGear size={14} />}>
					Settings
				</Menu.Item>
				{isModerator && (
					<Menu.Item component={Link} href="/moderation" icon={<BsShieldCheck size={14} />}>
						Moderation
					</Menu.Item>
				)}
				<Menu.Divider />
				<Menu.Item icon={<BsBoxArrowRight size={14} />} onClick={signOut}>
					Sign out
				</Menu.Item>
			</Menu.Dropdown>
		</Menu>
	)
}

export default UserMenu
