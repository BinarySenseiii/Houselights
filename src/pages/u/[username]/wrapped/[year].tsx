import PosterCard from '@/components/library/PosterCard'
import Meta from '@/components/Seo'
import { EmptyState } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { computeWrapped } from '@/features/library/insights'
import { useLibrary } from '@/features/library/LibraryProvider'
import { formatHours } from '@/features/library/stats'
import { LibraryEntry } from '@/features/library/types'
import { usePublicLibrary, useProfileByUsername } from '@/features/profile/usePublicProfile'
import PageShell from '@/layout/PageShell'
import { Button, Group, Skeleton, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { BsBoxArrowUp, BsCheck2, BsLock } from 'react-icons/bs'

/** A key film as a ticket stub: poster, then a perforated edge, then what it was. */
const Stub = ({ label, entry, note }: { label: string; entry: LibraryEntry | null; note?: string }) =>
	entry ? (
		<div
			className="flex items-stretch rounded-lg overflow-hidden"
			style={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}
		>
			<div className="w-[84px] shrink-0 p-2">
				<PosterCard movie={entry} showStatus={false} showActions={false} hideMeta />
			</div>
			<div className="flex-1 min-w-0 p-4" style={{ borderLeft: '2px dashed var(--rr-line)' }}>
				<Text size="xs" fw={700} color="dimmed">
					{label}
				</Text>
				<Text fw={700} size="lg" lineClamp={2} className="leading-tight mt-1">
					{entry.title}
				</Text>
				{note && (
					<Text size="sm" color="dimmed" mt={4}>
						{note}
					</Text>
				)}
			</div>
		</div>
	) : null

const Figure = ({ value, label }: { value: string | number; label: string }) => (
	<div>
		<div className="rr-display leading-none" style={{ fontSize: 'clamp(44px, 7vw, 76px)', fontWeight: 800 }}>
			{value}
		</div>
		<Text size="sm" color="dimmed" mt={6}>
			{label}
		</Text>
	</div>
)

const ShareButton = ({ title }: { title: string }) => {
	const [copied, setCopied] = useState(false)
	const share = async () => {
		const url = window.location.href
		try {
			if (navigator.share) {
				await navigator.share({ title, url })
				return
			}
			await navigator.clipboard.writeText(url)
			setCopied(true)
			toast.success('Link copied')
			setTimeout(() => setCopied(false), 2500)
		} catch (err) {
			// Closing the share sheet is not an error.
			if ((err as Error)?.name !== 'AbortError') toast.error('Couldn’t share the link. Copy it from the address bar.')
		}
	}
	return (
		<Button leftIcon={copied ? <BsCheck2 size={16} /> : <BsBoxArrowUp size={15} />} onClick={share}>
			{copied ? 'Link copied' : 'Share'}
		</Button>
	)
}

export default function WrappedPage() {
	const router = useRouter()
	const username = typeof router.query.username === 'string' ? router.query.username : undefined
	const year = Number(router.query.year)
	const validYear = Number.isInteger(year) && year >= 1990 && year <= new Date().getFullYear()
	const state = useProfileByUsername(username)
	const { user } = useAuth()
	const own = useLibrary()

	const profile = state.status === 'ready' ? state.profile : null
	const isOwner = !!user && profile?.uid === user.uid
	const canSee = !!profile && (isOwner || !profile.isPrivate)
	const visitor = usePublicLibrary(profile?.uid, canSee && !isOwner)
	const entries = isOwner ? own.entries : visitor.entries
	const loading = state.status === 'loading' || (isOwner ? own.loading : visitor.loading)
	const wrapped = useMemo(() => computeWrapped(entries, validYear ? year : 0), [entries, year, validYear])
	const firstName = profile?.displayName.split(' ')[0] ?? ''
	const name = firstName ? firstName[0].toUpperCase() + firstName.slice(1) : ''

	if (state.status === 'not-found' || (router.isReady && !validYear)) {
		return (
			<PageShell>
				<Meta title="Wrapped not found" />
				<EmptyState title="There’s no Wrapped here" body="Check the username and year in the link." />
			</PageShell>
		)
	}

	if (loading || !profile) {
		return (
			<PageShell>
				<Skeleton height={180} width="60%" />
				<Skeleton height={90} mt="xl" />
			</PageShell>
		)
	}

	const title = `${name}’s ${year} in movies`

	if (!canSee) {
		return (
			<PageShell>
				<Meta title={title} />
				<EmptyState icon={<BsLock />} title="This Wrapped is private" body={`${profile.displayName} keeps their lists to themselves.`} />
			</PageShell>
		)
	}

	return (
		<PageShell>
			<Meta title={title} />
			<header className="mb-12">
				<div
					className="rr-display select-none leading-[0.8]"
					style={{ fontSize: 'clamp(120px, 26vw, 300px)', fontWeight: 900, color: 'var(--rr-red)' }}
					aria-hidden
				>
					{year}
				</div>
				<Group position="apart" align="flex-end" mt="md">
					<Title order={1} className="rr-display" style={{ fontSize: 'clamp(28px, 4vw, 44px)' }}>
						{name}’s year in movies
					</Title>
					<Group spacing="xs">
						{isOwner && (
							<Button component={Link} href="/stats" variant="default">
								All stats
							</Button>
						)}
						<ShareButton title={title} />
					</Group>
				</Group>
			</header>

			{wrapped.watched.length === 0 ? (
				<EmptyState
					title={`Nothing marked watched in ${year}`}
					body={isOwner ? 'Mark movies as watched and they’ll show up here.' : `${profile.displayName} hasn’t logged a film this year yet.`}
				/>
			) : (
				<Stack spacing={56}>
					<div className="grid gap-8 grid-cols-2 md:grid-cols-4">
						<Figure value={wrapped.watched.length} label={wrapped.watched.length === 1 ? 'film' : 'films'} />
						<Figure value={formatHours(wrapped.minutes).replace(' h', '')} label="hours in the dark" />
						{wrapped.topGenre && <Figure value={wrapped.topGenre} label="most watched genre" />}
						{wrapped.topDecade && <Figure value={wrapped.topDecade} label="favourite decade" />}
					</div>

					<div className="grid gap-4 md:grid-cols-2">
						<Stub label="First of the year" entry={wrapped.first} note={wrapped.first?.year ? `${wrapped.first.year}` : undefined} />
						{wrapped.latest?.movieId !== wrapped.first?.movieId && (
							<Stub label="Most recent" entry={wrapped.latest} note={wrapped.latest?.year ? `${wrapped.latest.year}` : undefined} />
						)}
						<Stub
							label="Highest rated"
							entry={wrapped.highestRated}
							note={wrapped.highestRated?.rating ? `${wrapped.highestRated.rating.toFixed(1)} on TMDB` : undefined}
						/>
						<Stub
							label="Longest sit"
							entry={wrapped.longest}
							note={wrapped.longest ? `${wrapped.longest.runtime} minutes` : undefined}
						/>
					</div>

					{wrapped.busiestMonth && wrapped.watched.length > 2 && (
						<Text className="rr-display" style={{ fontSize: 'clamp(26px, 3.4vw, 40px)', lineHeight: 1.15 }} maw={820}>
							Busiest month: <span style={{ color: 'var(--rr-amber)' }}>{wrapped.busiestMonth}</span>
							{wrapped.favouritesThisYear.length > 0 &&
								`. ${wrapped.favouritesThisYear.length} new ${wrapped.favouritesThisYear.length === 1 ? 'favourite' : 'favourites'}.`}
						</Text>
					)}

					<section aria-labelledby="every-film">
						<Title order={2} id="every-film" mb="md">
							Every film, in order
						</Title>
						<div className="rr-poster-grid">
							{wrapped.watched.map(entry => (
								<PosterCard key={entry.movieId} movie={entry} showStatus={false} showActions={false} />
							))}
						</div>
					</section>
				</Stack>
			)}
		</PageShell>
	)
}
