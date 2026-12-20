import { Container } from '@/components/ui'
import { Stack, Text, Title } from '@mantine/core'
import React, { ReactNode } from 'react'
import { HEADER_HEIGHT } from './Navigation/Navigation.styled'

interface PageShellProps {
	title?: string
	description?: ReactNode
	actions?: ReactNode
	children: ReactNode
	/** Pages with their own full-bleed hero handle the header offset themselves. */
	bleed?: boolean
}

/** Standard page frame: clears the fixed header and sets the page title block. */
const PageShell = ({ title, description, actions, children, bleed = false }: PageShellProps) => (
	<main style={{ paddingTop: bleed ? 0 : HEADER_HEIGHT + 28, paddingBottom: 64, flex: 1 }}>
		{bleed ? (
			children
		) : (
			<Container className="w-full">
				{title && (
					<div className="flex flex-wrap items-end justify-between gap-4 mb-8">
						<Stack spacing={6}>
							<Title order={1}>{title}</Title>
							{description && (
								<Text color="dimmed" maw={640}>
									{description}
								</Text>
							)}
						</Stack>
						{actions}
					</div>
				)}
				{children}
			</Container>
		)}
	</main>
)

export default PageShell
