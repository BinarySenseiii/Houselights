import { useAchievements } from '@/features/achievements/useAchievements'
import { LibraryEntry } from '@/features/library/types'
import { Group, Skeleton, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React from 'react'
import AchievementBadge from './AchievementBadge'

/** Level, XP and earned badges on a profile, worked out from what the visitor can see of it. */
const ProfileAchievements = ({ uid, entries, isOwner }: { uid: string; entries: LibraryEntry[]; isOwner: boolean }) => {
	const { summary, loading } = useAchievements(uid, entries, isOwner)
	const earned = summary.unlocked

	return (
		<section aria-label="Achievements">
			<Group position="apart" align="flex-end" mb="sm">
				<div>
					<Title order={3}>Achievements</Title>
					{loading ? (
						<Skeleton h={14} w={160} mt={6} />
					) : (
						<Text size="sm" color="dimmed" mt={2}>
							Level {summary.level.level} · {summary.xp.toLocaleString()} XP · {earned.length} of {summary.states.length} earned
						</Text>
					)}
				</div>
				{isOwner && (
					<Link href="/achievements" className="no-underline">
						<Text size="sm" fw={600} color="var(--rr-text)" className="hover:underline">
							See all
						</Text>
					</Link>
				)}
			</Group>
			{!loading && earned.length === 0 ? (
				<Text size="sm" color="dimmed">
					{isOwner ? 'Mark a movie as watched to earn your first badge.' : 'No badges earned yet.'}
				</Text>
			) : (
				<Stack>
					<div className="flex flex-wrap gap-5">
						{earned.map(s => (
							<div key={s.def.id} style={{ width: 84 }}>
								<AchievementBadge state={s} size="sm" />
							</div>
						))}
					</div>
				</Stack>
			)}
		</section>
	)
}

export default ProfileAchievements
