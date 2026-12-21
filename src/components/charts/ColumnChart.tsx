import { Count } from '@/features/library/insights'
import React, { useState } from 'react'

const HEIGHT = 160
const AXIS = 22
const BAR_MAX = 24

/**
 * Columns over an ordered axis (months, decades). Values show on hover or focus, and the tallest column
 * is labelled, rather than a number on every column.
 */
const ColumnChart = ({ data, unit }: { data: Count[]; unit: string }) => {
	const [active, setActive] = useState<number | null>(null)
	const max = Math.max(1, ...data.map(d => d.value))
	const peak = data.findIndex(d => d.value === max)
	const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max]

	return (
		<div className="relative" style={{ height: HEIGHT + AXIS }}>
			{/* Recessive gridlines with clean tick values. */}
			{ticks.map(t => (
				<div
					key={t}
					aria-hidden
					className="absolute left-0 right-0 flex items-center gap-2"
					style={{ bottom: AXIS + (t / max) * HEIGHT, transform: 'translateY(50%)' }}
				>
					<span className="text-[11px] w-5 text-right tabular-nums" style={{ color: 'var(--rr-muted)' }}>
						{t}
					</span>
					<span className="flex-1" style={{ height: 1, background: 'var(--rr-line)' }} />
				</div>
			))}
			<div className="absolute flex items-end" style={{ left: 28, right: 0, bottom: 0, top: 0 }}>
				{data.map((d, i) => {
					const h = (d.value / max) * HEIGHT
					const show = active === i || (active === null && i === peak && d.value > 0)
					return (
						<button
							key={`${d.label}-${i}`}
							type="button"
							className="relative flex-1 flex flex-col items-center justify-end h-full bg-transparent border-0 p-0 cursor-default focus-visible:outline focus-visible:outline-2"
							style={{ outlineColor: 'var(--rr-amber)' }}
							onMouseEnter={() => setActive(i)}
							onMouseLeave={() => setActive(null)}
							onFocus={() => setActive(i)}
							onBlur={() => setActive(null)}
							aria-label={`${d.label}: ${d.value} ${unit}`}
						>
							{show && (
								<span
									className="absolute text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded"
									style={{
										bottom: AXIS + h + 6,
										color: 'var(--rr-text)',
										background: active === i ? 'var(--rr-raised)' : 'transparent',
										whiteSpace: 'nowrap',
									}}
								>
									{d.value}
									{active === i ? ` ${unit}` : ''}
								</span>
							)}
							<span
								aria-hidden
								style={{
									width: `min(${BAR_MAX}px, 70%)`,
									height: Math.max(d.value ? 3 : 0, h),
									background: 'var(--rr-chart)',
									opacity: active === null || active === i ? 1 : 0.55,
									borderRadius: '4px 4px 0 0',
									transition: 'opacity 120ms',
								}}
							/>
							<span className="text-[11px] mt-1.5" style={{ height: AXIS - 6, color: 'var(--rr-muted)' }}>
								{d.label}
							</span>
						</button>
					)
				})}
			</div>
		</div>
	)
}

export default ColumnChart
