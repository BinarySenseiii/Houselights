import { Count } from '@/features/library/insights'
import React from 'react'

/**
 * Horizontal bars for ranked categories: label, a thin bar from a shared baseline, the count at the tip.
 * One series, so one colour and no legend.
 */
const BarList = ({ data, unit }: { data: Count[]; unit: string }) => {
	const max = Math.max(1, ...data.map(d => d.value))
	return (
		<ul className="m-0 p-0 list-none flex flex-col gap-2.5">
			{data.map(d => (
				<li
					key={d.label}
					className="grid items-center gap-3"
					style={{ gridTemplateColumns: 'minmax(84px, 140px) 1fr' }}
					title={`${d.label}: ${d.value} ${unit}`}
				>
					<span className="text-sm truncate" style={{ color: 'var(--rr-muted)' }}>
						{d.label}
					</span>
					<span className="flex items-center gap-2 min-w-0">
						<span
							aria-hidden
							style={{
								height: 12,
								width: `${Math.max(2, (d.value / max) * 100)}%`,
								maxWidth: 'calc(100% - 36px)',
								background: 'var(--rr-chart)',
								borderRadius: '0 4px 4px 0',
							}}
						/>
						<span className="text-sm font-semibold tabular-nums" style={{ color: 'var(--rr-text)' }}>
							{d.value}
						</span>
					</span>
				</li>
			))}
		</ul>
	)
}

export default BarList
