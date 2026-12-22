import { getSmallPosterImage } from '@/api/config'
import noPoster from '@/assets/images/no-poster.webp'
import Meta from '@/components/Seo'
import { EmptyState, RatingBadge } from '@/components/ui'
import { explain } from '@/features/assistant/interpret'
import { useAssistant } from '@/features/assistant/useAssistant'
import { tmdbTitleHref } from '@/features/movies/snapshot'
import PageShell from '@/layout/PageShell'
import { Badge, Button, Group, Skeleton, Stack, Text, Textarea, UnstyledButton } from '@mantine/core'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useEffect, useState } from 'react'
import { BsChatSquareText } from 'react-icons/bs'

const EXAMPLES = [
	'A psychological thriller with an unexpected ending, released after 2015',
	'A funny 90s rom-com under 2 hours',
	'Best Korean crime movies',
	'Hidden gems about time travel',
	'A classic western',
]

/** The request lives in the address (?q=), so a search can be shared and the back button works. */
export default function AssistantPage() {
	const router = useRouter()
	const q = typeof router.query.q === 'string' ? router.query.q : ''
	const [text, setText] = useState(q)
	useEffect(() => setText(q), [q])
	const { data, isFetching, isError } = useAssistant(q)

	const ask = (value: string) => {
		const next = value.trim()
		if (!next) return
		router.push({ pathname: '/assistant', query: { q: next } }, undefined, { shallow: true })
	}

	const understood = data?.interpretation.understood ?? []

	return (
		<PageShell title="Movie assistant" description="Describe the movie you’re in the mood for. It picks out genres, years, runtime, language, how well-liked it should be and story elements, then finds matches on TMDB.">
			<Meta title="Movie assistant" />
			<form
				onSubmit={e => {
					e.preventDefault()
					ask(text)
				}}
				className="max-w-[760px]"
			>
				<Textarea
					aria-label="Describe what you want to watch"
					placeholder="A psychological thriller with an unexpected ending, released after 2015"
					autosize
					minRows={2}
					maxLength={300}
					value={text}
					onChange={e => setText(e.currentTarget.value)}
					onKeyDown={e => {
						if (e.key === 'Enter' && !e.shiftKey) {
							e.preventDefault()
							ask(text)
						}
					}}
				/>
				<Group position="apart" mt="sm">
					<Text size="xs" color="dimmed">
						Press Enter to search. Shift+Enter for a new line.
					</Text>
					<Button type="submit" loading={isFetching} disabled={!text.trim()}>
						Find movies
					</Button>
				</Group>
			</form>

			{!q && (
				<Stack spacing="xs" mt="xl" maw={760}>
					<Text size="sm" color="dimmed" fw={600}>
						Try one of these
					</Text>
					<Group spacing="xs">
						{EXAMPLES.map(ex => (
							<UnstyledButton
								key={ex}
								onClick={() => ask(ex)}
								className="rounded-md px-3 py-1.5 text-sm"
								style={{ border: '1px solid var(--rr-line)', color: 'var(--rr-text)' }}
							>
								{ex}
							</UnstyledButton>
						))}
					</Group>
				</Stack>
			)}

			{q && (
				<div className="mt-10">
					{isError ? (
						<EmptyState compact title="Something went wrong" body="TMDB didn’t answer. Try again in a moment." action={<Button onClick={() => router.replace(router.asPath)}>Try again</Button>} />
					) : !data ? (
						<Stack aria-busy="true">
							<Skeleton h={20} w={320} />
							{Array.from({ length: 4 }).map((_, i) => (
								<Skeleton key={i} h={96} />
							))}
						</Stack>
					) : understood.length === 0 ? (
						<EmptyState
							compact
							icon={<BsChatSquareText />}
							title="I couldn’t pick anything out of that"
							body="Mention a genre (thriller, comedy), a time (after 2015, the 90s), a length (under 2 hours), a language (Korean) or a story element (time travel, twist ending)."
						/>
					) : (
						<Stack spacing="lg">
							<div>
								<Text size="sm" color="dimmed" mb={6}>
									Understood
								</Text>
								<Group spacing={6}>
									{understood.map(u => (
										<Badge
											key={`${u.kind}-${u.label}`}
											variant="outline"
											color="gray"
											radius="sm"
											style={data.relaxed.includes('story keywords') && u.kind === 'keyword' ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}
										>
											{u.label}
										</Badge>
									))}
								</Group>
								{data.relaxed.length > 0 && (
									<Text size="sm" mt="sm">
										Nothing matched everything, so I set aside the {data.relaxed.join(' and ')} to find these.
									</Text>
								)}
							</div>

							{data.results.length === 0 ? (
								<EmptyState compact title="No movies match that" body="Try fewer details, or a wider time range." />
							) : (
								<ol className="m-0 p-0">
									{data.results.map(m => {
										const why = explain(m, data.interpretation, data.keywordLabels)
										const year = m.release_date?.slice(0, 4)
										return (
											<li key={m.id} className="list-none" style={{ borderBottom: '1px solid var(--rr-line)' }}>
												<Link href={tmdbTitleHref(m.id)} className="no-underline flex gap-4 py-3 group">
													<div className="relative shrink-0 w-[64px] aspect-[2/3] overflow-hidden rounded" style={{ background: 'var(--rr-surface)' }}>
														<Image fill src={getSmallPosterImage(m.poster_path) || noPoster} alt="" sizes="64px" className="object-cover" />
													</div>
													<div className="min-w-0 flex-1">
														<Group position="apart" noWrap>
															<Text fw={700} color="var(--rr-text)" className="group-hover:underline" lineClamp={1}>
																{m.title}
																{year ? ` (${year})` : ''}
															</Text>
															<RatingBadge value={m.vote_count && m.vote_count > 20 ? m.vote_average : null} size="xs" />
														</Group>
														{why && (
															<Text size="sm" color="dimmed" mt={2}>
																{why}
															</Text>
														)}
														{m.overview && (
															<Text size="sm" mt={6} lineClamp={2}>
																{m.overview}
															</Text>
														)}
													</div>
												</Link>
											</li>
										)
									})}
								</ol>
							)}
						</Stack>
					)}
				</div>
			)}
		</PageShell>
	)
}
