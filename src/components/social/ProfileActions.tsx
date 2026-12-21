import { useAuth } from '@/features/auth/AuthProvider'
import { Profile } from '@/features/profile/types'
import { block, unblock } from '@/features/social/firestore'
import { useSocial } from '@/features/social/SocialProvider'
import { Button, Group, Menu, Modal, Stack, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { BsSlashCircle } from 'react-icons/bs'
import ContentMenu from './ContentMenu'
import FollowButton from './FollowButton'

/** Follow, and a menu with Block and Report, on someone else's profile. */
const ProfileActions = ({ profile }: { profile: Profile }) => {
	const { user } = useAuth()
	const { blocked } = useSocial()
	const [confirm, { open, close }] = useDisclosure(false)
	const [busy, setBusy] = useState(false)
	if (!user || user.uid === profile.uid) return null
	const isBlocked = blocked.has(profile.uid)

	const doBlock = async () => {
		setBusy(true)
		try {
			await block(user.uid, profile.uid)
			toast.success(`Blocked ${profile.displayName}`)
			close()
		} catch (err) {
			console.error(err)
			toast.error('Could not block. Try again.')
		} finally {
			setBusy(false)
		}
	}

	const doUnblock = async () => {
		setBusy(true)
		try {
			await unblock(user.uid, profile.uid)
			toast.success(`Unblocked ${profile.displayName}`)
		} catch {
			toast.error('Could not unblock. Try again.')
		} finally {
			setBusy(false)
		}
	}

	if (isBlocked)
		return (
			<Button variant="default" onClick={doUnblock} loading={busy} loaderPosition="center">
				Unblock
			</Button>
		)

	return (
		<Group spacing="xs">
			<FollowButton uid={profile.uid} username={profile.username} name={profile.displayName} />
			<ContentMenu
				label={`More options for ${profile.displayName}`}
				noun="profile"
				report={{
					targetType: 'profile',
					targetPath: `profiles/${profile.uid}`,
					targetOwnerUid: profile.uid,
					href: `/u/${profile.username}`,
					excerpt: `${profile.displayName}: ${profile.bio}`,
				}}
			>
				<Menu.Item icon={<BsSlashCircle size={13} />} color="red" onClick={open}>
					Block {profile.displayName}
				</Menu.Item>
			</ContentMenu>
			<Modal opened={confirm} onClose={close} title={`Block ${profile.displayName}?`} centered>
				<Stack spacing="md">
					<Text size="sm">
						They won’t be able to follow you, comment on your discussions, reply to your reviews or send you
						notifications. Their reviews, replies and activity will be hidden from you. They aren’t told.
					</Text>
					<Group position="right">
						<Button variant="default" onClick={close}>
							Cancel
						</Button>
						<Button color="red" onClick={doBlock} loading={busy} loaderPosition="center">
							Block
						</Button>
					</Group>
				</Stack>
			</Modal>
		</Group>
	)
}

export default ProfileActions
