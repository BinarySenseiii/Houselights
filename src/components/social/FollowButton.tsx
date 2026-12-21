import { useAuth } from '@/features/auth/AuthProvider'
import { follow, unfollow } from '@/features/social/firestore'
import { useSocial } from '@/features/social/SocialProvider'
import { Button, ButtonProps } from '@mantine/core'
import { FirebaseError } from 'firebase/app'
import React, { useState } from 'react'
import toast from 'react-hot-toast'

interface FollowButtonProps extends Omit<ButtonProps, 'onClick' | 'children'> {
	uid: string
	username: string | null
	name: string
}

/** Follow / Following. Hover on Following reads "Unfollow", so the action is clear before it happens. */
const FollowButton = ({ uid, username, name, ...props }: FollowButtonProps) => {
	const { user, profile, signIn } = useAuth()
	const { following, blocked } = useSocial()
	const [busy, setBusy] = useState(false)
	const [hover, setHover] = useState(false)
	if (user?.uid === uid || blocked.has(uid)) return null
	const isFollowing = following.has(uid)

	const toggle = async () => {
		if (!user) return signIn()
		setBusy(true)
		try {
			if (isFollowing) await unfollow(user.uid, uid)
			else {
				await follow(user, profile, { uid, username })
				toast.success(`Following ${name}`)
			}
		} catch (err) {
			const denied = err instanceof FirebaseError && err.code === 'permission-denied'
			toast.error(denied ? `You can’t follow ${name}.` : 'That didn’t save. Try again.')
		} finally {
			setBusy(false)
		}
	}

	return (
		<Button
			{...props}
			variant={isFollowing ? 'default' : 'filled'}
			onClick={toggle}
			loading={busy}
			loaderPosition="center"
			onMouseEnter={() => setHover(true)}
			onMouseLeave={() => setHover(false)}
			aria-pressed={isFollowing}
			aria-label={isFollowing ? `Unfollow ${name}` : `Follow ${name}`}
		>
			{isFollowing ? (hover ? 'Unfollow' : 'Following') : 'Follow'}
		</Button>
	)
}

export default FollowButton
