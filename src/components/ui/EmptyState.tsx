import { Stack, Text, Title } from '@mantine/core'
import React, { ReactNode } from 'react'

interface EmptyStateProps {
	icon?: ReactNode
	title: string
	body?: ReactNode
	action?: ReactNode
	compact?: boolean
}

const EmptyState = ({ icon, title, body, action, compact = false }: EmptyStateProps) => (
	<Stack
		align="center"
		justify="center"
		spacing="xs"
		py={compact ? 'lg' : 48}
		px="md"
		sx={{ border: '1px dashed var(--rr-line)', borderRadius: 8, textAlign: 'center' }}
	>
		{icon && <div style={{ color: 'var(--rr-muted)', fontSize: 28, lineHeight: 1 }}>{icon}</div>}
		<Title order={4}>{title}</Title>
		{body && (
			<Text size="sm" color="dimmed" maw={420}>
				{body}
			</Text>
		)}
		{action && <div style={{ marginTop: 8 }}>{action}</div>}
	</Stack>
)

export default EmptyState
