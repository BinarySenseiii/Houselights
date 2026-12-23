'use client'

import { Crown, WifiOff } from 'lucide-react'
import { UserAvatar } from '@/components/user/user-avatar'
import { type LudoColor } from '@/features/ludo/board'
import { cn } from '@/lib/utils'
import { ColorMark, SWATCH } from './palette'

export function TimerRing({ fraction, color, size }: { fraction: number | null; color: string; size: number }) {
	if (fraction === null) return null
	const r = size / 2 - 2
	const length = 2 * Math.PI * r
	const urgent = fraction < 0.25
	return (
		<svg className="pointer-events-none absolute inset-0 -rotate-90" viewBox={`0 0 ${size} ${size}`} aria-hidden>
			<circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={3} />
			<circle
				cx={size / 2}
				cy={size / 2}
				r={r}
				fill="none"
				stroke={urgent ? '#e5484d' : color}
				strokeWidth={3}
				strokeLinecap="round"
				strokeDasharray={length}
				strokeDashoffset={length * (1 - Math.max(0, Math.min(1, fraction)))}
				className="transition-[stroke-dashoffset] duration-300 ease-linear"
			/>
		</svg>
	)
}

export function SeatCard({
	name,
	photo,
	color,
	you,
	host,
	active,
	timer,
	home,
	progress,
	away,
	compact,
	align,
	children,
}: {
	name: string
	photo: string
	color: LudoColor
	you: boolean
	host: boolean
	active: boolean
	timer: number | null
	home: number
	progress: number
	away: boolean
	compact: boolean
	align: 'start' | 'end'
	children?: React.ReactNode
}) {
	const s = SWATCH[color]
	const avatar = compact ? 36 : 48
	return (
		<div
			className={cn(
				cn(compact ? 'gap-1.5 px-1.5 py-1.5' : 'gap-2.5 px-2.5 py-2'),
				'flex min-w-0 items-center rounded-2xl border transition-all duration-300',
				align === 'end' && 'flex-row-reverse text-right',
				active
					? 'border-transparent bg-white/10 shadow-[0_8px_30px_-8px_rgba(0,0,0,0.6)]'
					: 'border-white/5 bg-white/[0.03]',
			)}
			style={active ? { boxShadow: `0 0 0 1.5px ${s.fill}, 0 10px 30px -10px ${s.fill}` } : undefined}
			aria-current={active ? 'true' : undefined}
		>
			<div className="relative shrink-0" style={{ width: avatar, height: avatar }}>
				<TimerRing fraction={active ? timer : null} color={s.fill} size={avatar} />
				<div className="absolute inset-[5px]">
					<UserAvatar name={name} photo={photo} className="size-full" />
				</div>
				<ColorMark color={color} className="absolute -right-0.5 -bottom-0.5 size-4 drop-shadow" />
			</div>
			<div className="min-w-0 flex-1">
				<p
					className={cn('flex min-w-0 items-center gap-1 text-sm font-semibold', align === 'end' && 'flex-row-reverse')}
					title={you ? undefined : name}
				>
					<span className="truncate">{you ? 'You' : name}</span>
					{host && <Crown className="size-3.5 shrink-0 text-bulb" aria-label="Table host" />}
					{away && <WifiOff className="size-3.5 shrink-0 text-muted-foreground" aria-label="Missed a turn" />}
				</p>
				<p className="truncate text-xs text-muted-foreground">
					<span className="sr-only">{s.label}, </span>
					{home}/4 home
				</p>
				<div
					className={cn(
						'mt-1 h-1 w-full max-w-24 overflow-hidden rounded-full bg-white/10',
						align === 'end' && 'ml-auto',
					)}
					aria-hidden
				>
					<div
						className="h-full rounded-full transition-all duration-500"
						style={{ width: `${Math.round(progress * 100)}%`, background: s.fill }}
					/>
				</div>
			</div>
			{children}
		</div>
	)
}
