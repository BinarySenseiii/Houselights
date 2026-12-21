import { useAuth } from '@/features/auth/AuthProvider'
import { useProfiles } from '@/features/collections/hooks'
import { initialsOf } from '@/features/profile/types'
import { unblock } from '@/features/social/firestore'
import { useSocial } from '@/features/social/SocialProvider'
import { Avatar, Button, Group, Stack, Text } from '@mantine/core'
import React from 'react'
import toast from 'react-hot-toast'

const BlockedAccounts = () => {
	const { user } = useAuth()
	const { blocked } = useSocial()
	const people = useProfiles(Array.from(blocked).sort())
	if (!user) return null
	if (!blocked.size)
		return (
			<Text size="sm" color="dimmed">
				You haven’t blocked anyone.
			</Text>
		)
	return (
		<Stack spacing="sm">
			{people.map(p => (
				<Group key={p.uid} position="apart" noWrap>
					<Group spacing="sm" noWrap>
						<Avatar src={p.photoURL || undefined} radius="xl" size={32} imageProps={{ referrerPolicy: 'no-referrer' }}>
							{initialsOf(p.displayName)}
						</Avatar>
						<div>
							<Text size="sm" fw={600}>
								{p.displayName}
							</Text>
							{p.username && (
								<Text size="xs" color="dimmed">
									@{p.username}
								</Text>
							)}
						</div>
					</Group>
					<Button
						size="xs"
						variant="default"
						onClick={() =>
							unblock(user.uid, p.uid)
								.then(() => toast.success(`Unblocked ${p.displayName}`))
								.catch(() => toast.error('Could not unblock. Try again.'))
						}
					>
						Unblock
					</Button>
				</Group>
			))}
		</Stack>
	)
}

export default BlockedAccounts
