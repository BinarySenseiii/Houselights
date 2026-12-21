import { Count } from '@/features/library/insights'
import { Paper, SegmentedControl, Table, Text, Title } from '@mantine/core'
import React, { ReactNode, useState } from 'react'

interface ChartCardProps {
	title: string
	description?: string
	data: Count[]
	valueLabel: string
	children: ReactNode
	empty?: string
}

/** A chart with a title and a Chart/Table switch, so every value can also be read as text. */
const ChartCard = ({ title, description, data, valueLabel, children, empty }: ChartCardProps) => {
	const [view, setView] = useState<'chart' | 'table'>('chart')
	const hasData = data.some(d => d.value > 0)
	return (
		<Paper p={{ base: 'md', sm: 'lg' }} radius="md" sx={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
			<div className="flex items-start justify-between gap-4 mb-4">
				<div>
					<Title order={3}>{title}</Title>
					{description && (
						<Text size="sm" color="dimmed" mt={2}>
							{description}
						</Text>
					)}
				</div>
				{hasData && (
					<SegmentedControl
						size="xs"
						value={view}
						onChange={v => setView(v as 'chart' | 'table')}
						data={[
							{ value: 'chart', label: 'Chart' },
							{ value: 'table', label: 'Table' },
						]}
						aria-label={`Show ${title} as`}
					/>
				)}
			</div>
			{!hasData ? (
				<Text size="sm" color="dimmed" py="lg">
					{empty ?? 'Nothing to show yet.'}
				</Text>
			) : view === 'chart' ? (
				children
			) : (
				<Table fontSize="sm" verticalSpacing={6}>
					<thead>
						<tr>
							<th>{title}</th>
							<th style={{ textAlign: 'right' }}>{valueLabel}</th>
						</tr>
					</thead>
					<tbody>
						{data.map(d => (
							<tr key={d.label}>
								<td>{d.label}</td>
								<td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{d.value}</td>
							</tr>
						))}
					</tbody>
				</Table>
			)}
		</Paper>
	)
}

export default ChartCard
