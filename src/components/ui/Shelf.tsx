import { AspectRatio, Group, Skeleton, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React, { ReactNode } from 'react'

interface ShelfProps {
	title: string
	description?: string
	seeAllHref?: string
	seeAllLabel?: string
	loading?: boolean
	empty?: ReactNode
	children?: ReactNode
	count?: number
}

/** A titled, horizontally scrolling row of posters. */
const Shelf = ({ title, description, seeAllHref, seeAllLabel = 'See all', loading, empty, children, count }: ShelfProps) => {
	const isEmpty = !loading && (count === 0 || React.Children.count(children) === 0)
	return (
		<section aria-label={title}>
		<Stack spacing="sm">
			<Group position="apart" align="flex-end" noWrap>
				<div>
					<Title order={3}>{title}</Title>
					{description && (
						<Text size="sm" color="dimmed" mt={2}>
							{description}
						</Text>
					)}
				</div>
				{seeAllHref && !isEmpty && (
					<Link href={seeAllHref} className="no-underline shrink-0">
						<Text size="sm" fw={600} color="var(--rr-text)" className="hover:underline">
							{seeAllLabel}
						</Text>
					</Link>
				)}
			</Group>
			{loading ? (
				<div className="rr-shelf" aria-busy="true">
					{Array.from({ length: 7 }).map((_, i) => (
						<div key={i}>
							<AspectRatio ratio={2 / 3}>
								<Skeleton radius="sm" />
							</AspectRatio>
							<Skeleton height={12} mt={10} width="80%" />
						</div>
					))}
				</div>
			) : isEmpty ? (
				empty ?? null
			) : (
				<div className="rr-shelf">{children}</div>
			)}
		</Stack>
		</section>
	)
}

export default Shelf
