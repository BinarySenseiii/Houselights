import { Text } from '@mantine/core'
import React from 'react'

export interface Stat {
	label: string
	value: string | number
}

/** A row of personal numbers, divided like the stubs on a cinema ticket. */
const StatStrip = ({ stats }: { stats: Stat[] }) => (
	<dl className="rr-stat-strip m-0">
		{stats.map(stat => (
			<div key={stat.label} className="rr-stat">
				<dd className="m-0 rr-display" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1 }}>
					{stat.value}
				</dd>
				<dt>
					<Text size="xs" color="dimmed" mt={6}>
						{stat.label}
					</Text>
				</dt>
			</div>
		))}
	</dl>
)

export default StatStrip
