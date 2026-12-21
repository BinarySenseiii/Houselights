import BarList from '@/components/charts/BarList'
import ChartCard from '@/components/charts/ChartCard'
import ColumnChart from '@/components/charts/ColumnChart'
import PosterCard from '@/components/library/PosterCard'
import Meta from '@/components/Seo'
import { EmptyState, SignInPrompt, StatStrip } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLibrary } from '@/features/library/LibraryProvider'
import { computeInsights, watchedByMonth } from '@/features/library/insights'
import { formatHours } from '@/features/library/stats'
import { LibraryEntry } from '@/features/library/types'
import PageShell from '@/layout/PageShell'
import { Button, Group, Paper, Skeleton, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React, { useMemo } from 'react'
import { BsBarChart } from 'react-icons/bs'

const Extreme = ({ label, entry }: { label: string; entry: LibraryEntry | null }) =>
	entry ? (
		<div className="flex gap-4 items-center">
			<div style={{ width: 84 }} className="shrink-0">
				<PosterCard movie={entry} showStatus={false} showActions={false} hideMeta />
			</div>
			<div className="min-w-0">
				<Text size="xs" color="dimmed" fw={600}>
					{label}
				</Text>
				<Text fw={700} lineClamp={2}>
					{entry.title}
				</Text>
				<Text size="sm" color="dimmed">
					{entry.runtime} min{entry.year ? ` · ${entry.year}` : ''}
				</Text>
			</div>
		</div>
	) : null

export default function StatsPage() {
	const { user, profile, loading: authLoading } = useAuth()
	const { entries, loading } = useLibrary()
	const insights = useMemo(() => computeInsights(entries), [entries])
	const months = useMemo(() => watchedByMonth(entries), [entries])
	const thisYear = new Date().getFullYear()

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Your stats" />
				<SignInPrompt title="Your stats" body="Sign in and mark movies as watched to see your genres, decades and hours." />
			</PageShell>
		)
	}

	const wrappedHref = (year: number) => (profile?.username ? `/u/${profile.username}/wrapped/${year}` : '/settings#username')

	return (
		<PageShell
			title="Your stats"
			description="Worked out from the movies you’ve marked as watched."
			actions={
				insights.years.length > 0 ? (
					<Button component={Link} href={wrappedHref(insights.years[0])}>
						Your {insights.years[0]} Wrapped
					</Button>
				) : undefined
			}
		>
			<Meta title="Your stats" />
			{loading || authLoading ? (
				<Stack>
					<Skeleton height={60} width={420} />
					<Skeleton height={260} />
				</Stack>
			) : insights.watched === 0 ? (
				<EmptyState
					icon={<BsBarChart />}
					title="No watched movies yet"
					body="Mark movies as watched with the tick on any poster, and your genres, decades and hours appear here."
					action={
						<Button component={Link} href="/discover" variant="default">
							Find something to watch
						</Button>
					}
				/>
			) : (
				<Stack spacing={36}>
					<StatStrip
						stats={[
							{ label: 'Movies watched', value: insights.watched },
							{ label: 'Hours watched', value: formatHours(insights.minutes).replace(' h', '') },
							{ label: 'Average TMDB rating', value: insights.averageRating?.toFixed(1) ?? '–' },
							{ label: 'Favourites', value: insights.favourites },
						]}
					/>

					<div className="grid gap-5 md:grid-cols-2">
						<ChartCard title="Genres" description="How often each genre comes up." data={insights.genres} valueLabel="Movies">
							<BarList data={insights.genres} unit="movies" />
						</ChartCard>
						<ChartCard
							title="Last 12 months"
							description="Movies marked watched each month."
							data={months}
							valueLabel="Movies"
							empty="Nothing marked watched in the last year."
						>
							<ColumnChart data={months} unit="movies" />
						</ChartCard>
						<ChartCard title="Decades" description="When the films you watch were released." data={insights.decades} valueLabel="Movies">
							<ColumnChart data={insights.decades} unit="movies" />
						</ChartCard>
						<ChartCard title="Languages" description="Original language of each film." data={insights.languages} valueLabel="Movies">
							<BarList data={insights.languages} unit="movies" />
						</ChartCard>
					</div>

					{(insights.longest || insights.shortest) && (
						<Paper p="lg" radius="md" sx={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
							<Title order={3} mb="md">
								Longest and shortest
							</Title>
							<div className="grid gap-6 sm:grid-cols-2">
								<Extreme label="Longest" entry={insights.longest} />
								<Extreme label="Shortest" entry={insights.shortest} />
							</div>
						</Paper>
					)}

					{insights.years.length > 0 && (
						<section aria-labelledby="wrapped-years">
							<Title order={3} id="wrapped-years" mb={4}>
								Movie Wrapped
							</Title>
							<Text size="sm" color="dimmed" mb="md">
								{profile?.username
									? 'Your year in movies, on a page you can share.'
									: 'Choose a username first: Wrapped lives on your public profile.'}
							</Text>
							<Group spacing="xs">
								{insights.years.map(year => (
									<Button key={year} component={Link} href={wrappedHref(year)} variant={year === thisYear ? 'filled' : 'default'}>
										{year}
									</Button>
								))}
							</Group>
						</section>
					)}
				</Stack>
			)}
		</PageShell>
	)
}
