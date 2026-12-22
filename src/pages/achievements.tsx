import AchievementBadge from '@/components/achievements/AchievementBadge'
import Meta from '@/components/Seo'
import { SignInPrompt } from '@/components/ui'
import { AchievementGroup, XP, challenges } from '@/features/achievements/engine'
import { useAchievements } from '@/features/achievements/useAchievements'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLibrary } from '@/features/library/LibraryProvider'
import PageShell from '@/layout/PageShell'
import { Paper, Progress, Skeleton, Stack, Text, Title } from '@mantine/core'
import React, { useMemo } from 'react'
import { BsCheckCircleFill, BsCircle } from 'react-icons/bs'

const GROUPS: AchievementGroup[] = ['Watching', 'Range', 'Community']

const daysLeft = (end: Date) => {
	const d = Math.ceil((end.getTime() - Date.now()) / 86_400_000)
	return d <= 1 ? 'Ends today' : `${d} days left`
}

export default function AchievementsPage() {
	const { user, loading: authLoading } = useAuth()
	const { entries } = useLibrary()
	const { input, summary, loading } = useAchievements(user?.uid, entries, true)
	const current = useMemo(() => challenges(input), [input])

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Achievements" />
				<SignInPrompt title="Achievements" body="Sign in to earn XP and badges for the movies you watch, the reviews you write and the collections you build." />
			</PageShell>
		)
	}

	const { level, breakdown, states, unlocked } = summary
	const pct = level.span ? Math.round((level.into / level.span) * 100) : 0

	return (
		<PageShell title="Achievements" description="Earned from what you watch, write and share on ReelRiot. Everything here updates as you go.">
			<Meta title="Achievements" />
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
				<Paper p="lg" radius="md" style={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
					{loading ? (
						<Skeleton h={120} />
					) : (
						<Stack spacing="sm">
							<div className="flex items-end justify-between gap-4">
								<div>
									<Text size="xs" color="dimmed" fw={600}>
										Level
									</Text>
									<div className="rr-display leading-none" style={{ fontSize: 64, fontWeight: 800 }}>
										{level.level}
									</div>
								</div>
								<div className="text-right">
									<Text className="rr-display" style={{ fontSize: 28, fontWeight: 800 }}>
										{summary.xp.toLocaleString()} XP
									</Text>
									<Text size="xs" color="dimmed">
										{unlocked.length} of {states.length} achievements
									</Text>
								</div>
							</div>
							<Progress value={pct} size="sm" color="gray" aria-label={`${level.into} of ${level.span} XP to level ${level.level + 1}`} />
							<Text size="sm" color="dimmed">
								{(level.span - level.into).toLocaleString()} XP to level {level.level + 1}
							</Text>
						</Stack>
					)}
				</Paper>

				<Paper p="lg" radius="md" style={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
					<Title order={3} mb="sm">
						Where your XP comes from
					</Title>
					<table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
						<tbody>
							{breakdown.map(line => (
								<tr key={line.label} style={{ borderBottom: '1px solid var(--rr-line)' }}>
									<td className="py-1.5">{line.label}</td>
									<td className="py-1.5 text-right" style={{ color: 'var(--rr-muted)' }}>
										{line.count.toLocaleString()}
									</td>
									<td className="py-1.5 text-right font-semibold" style={{ width: 90 }}>
										{line.points.toLocaleString()}
									</td>
								</tr>
							))}
						</tbody>
					</table>
					<Text size="xs" color="dimmed" mt="sm">
						{XP.watched} per movie watched, {XP.review} per review, {XP.collection} per collection, {XP.discussion} per discussion and{' '}
						{XP.achievement} per achievement.
					</Text>
				</Paper>
			</div>

			<section aria-label="Challenges" className="mt-12">
				<Title order={2} mb="md">
					Challenges
				</Title>
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{current.map(c => (
						<Paper key={c.id} p="md" radius="md" style={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
							<div className="flex items-start gap-3">
								<div className="pt-0.5" aria-hidden>
									{c.done ? <BsCheckCircleFill color="var(--rr-text)" /> : <BsCircle color="var(--rr-muted)" />}
								</div>
								<div className="min-w-0 flex-1">
									<Text size="xs" color="dimmed" fw={600}>
										{c.period === 'week' ? 'This week' : 'This month'} · {c.done ? 'Done' : daysLeft(c.endsAt)}
									</Text>
									<Text fw={700}>{c.name}</Text>
									<Text size="sm" color="dimmed">
										{c.description}
									</Text>
									{c.target > 1 && (
										<>
											<Progress value={(c.value / c.target) * 100} size="xs" color="gray" mt={10} aria-label={`${c.value} of ${c.target}`} />
											<Text size="xs" color="dimmed" mt={4}>
												{c.value} of {c.target}
											</Text>
										</>
									)}
								</div>
							</div>
						</Paper>
					))}
				</div>
			</section>

			{GROUPS.map(group => (
				<section key={group} aria-label={group} className="mt-12">
					<Title order={2} mb="md">
						{group}
					</Title>
					<div className="grid gap-6 grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
						{states
							.filter(s => s.def.group === group)
							.map(s => (
								<AchievementBadge key={s.def.id} state={s} />
							))}
					</div>
				</section>
			))}
		</PageShell>
	)
}
