import { useProfiles } from '@/features/collections/hooks'
import { initialsOf } from '@/features/profile/types'
import { countFollows, followersQuery, followingQuery } from '@/features/social/firestore'
import { useSocial } from '@/features/social/SocialProvider'
import { Avatar, Group, Loader, Modal, ScrollArea, Stack, Tabs, Text, UnstyledButton } from '@mantine/core'
import { getDocs } from 'firebase/firestore'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import FollowButton from './FollowButton'

type Tab = 'followers' | 'following'

const PeopleList = ({ uids, onNavigate }: { uids: string[]; onNavigate: () => void }) => {
	const people = useProfiles(uids)
	const { blocked } = useSocial()
	const visible = people.filter(p => !blocked.has(p.uid))
	if (uids.length && !people.length) return <Loader size="sm" color="gray" mx="auto" my="lg" display="block" />
	if (!visible.length)
		return (
			<Text size="sm" color="dimmed" py="lg" ta="center">
				No one yet.
			</Text>
		)
	return (
		<Stack spacing={4}>
			{visible.map(p => (
				<Group key={p.uid} position="apart" noWrap py={6}>
					<UnstyledButton
						component={Link}
						href={p.username ? `/u/${p.username}` : '#'}
						onClick={onNavigate}
						className="flex items-center gap-3 min-w-0"
					>
						<Avatar src={p.photoURL || undefined} radius="xl" size={36} imageProps={{ referrerPolicy: 'no-referrer' }}>
							{initialsOf(p.displayName)}
						</Avatar>
						<div className="min-w-0">
							<Text size="sm" fw={600} lineClamp={1}>
								{p.displayName}
							</Text>
							{p.username && (
								<Text size="xs" color="dimmed">
									@{p.username}
								</Text>
							)}
						</div>
					</UnstyledButton>
					<FollowButton uid={p.uid} username={p.username} name={p.displayName} size="xs" />
				</Group>
			))}
		</Stack>
	)
}

/** "12 followers · 30 following", each opening the list. */
const FollowLists = ({ uid }: { uid: string }) => {
	const { following } = useSocial()
	const [counts, setCounts] = useState<{ followers: number; following: number } | null>(null)
	const [open, setOpen] = useState<Tab | null>(null)
	const [lists, setLists] = useState<Record<Tab, string[] | null>>({ followers: null, following: null })

	// Recount when your own follows change, so following someone updates their count straight away.
	const followingKey = Array.from(following).sort().join(',')
	useEffect(() => {
		let cancelled = false
		countFollows(uid)
			.then(c => !cancelled && setCounts(c))
			.catch(() => !cancelled && setCounts({ followers: 0, following: 0 }))
		return () => {
			cancelled = true
		}
	}, [uid, followingKey])

	useEffect(() => {
		if (!open) return
		let cancelled = false
		getDocs(open === 'followers' ? followersQuery(uid) : followingQuery(uid))
			.then(snap => {
				if (cancelled) return
				const ids = snap.docs.map(d => (open === 'followers' ? d.data().follower : d.data().followee) as string)
				setLists(l => ({ ...l, [open]: ids }))
			})
			.catch(() => !cancelled && setLists(l => ({ ...l, [open]: [] })))
		return () => {
			cancelled = true
		}
	}, [open, uid, followingKey])

	const stat = (tab: Tab, value: number | undefined, label: string) => (
		<UnstyledButton onClick={() => setOpen(tab)} className="hover:underline underline-offset-2">
			<Text size="sm" component="span" fw={700}>
				{value ?? '–'}
			</Text>{' '}
			<Text size="sm" component="span" color="dimmed">
				{label}
			</Text>
		</UnstyledButton>
	)

	return (
		<>
			<Group spacing="lg">
				{stat('followers', counts?.followers, counts?.followers === 1 ? 'follower' : 'followers')}
				{stat('following', counts?.following, 'following')}
			</Group>
			<Modal opened={!!open} onClose={() => setOpen(null)} title="People" centered size="md">
				<Tabs value={open ?? 'followers'} onTabChange={v => setOpen(v as Tab)}>
					<Tabs.List grow mb="sm">
						<Tabs.Tab value="followers">Followers</Tabs.Tab>
						<Tabs.Tab value="following">Following</Tabs.Tab>
					</Tabs.List>
				</Tabs>
				<ScrollArea.Autosize mah={420}>
					{open &&
						(lists[open] === null ? (
							<Loader size="sm" color="gray" mx="auto" my="lg" display="block" />
						) : (
							<PeopleList uids={lists[open] ?? []} onNavigate={() => setOpen(null)} />
						))}
				</ScrollArea.Autosize>
			</Modal>
		</>
	)
}

export default FollowLists
