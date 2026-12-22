import { AchievementState } from '@/features/achievements/engine'
import { Text, Tooltip } from '@mantine/core'
import React from 'react'
import { IconType } from 'react-icons'
import {
	BsAward,
	BsBook,
	BsCameraReels,
	BsChatQuote,
	BsCollection,
	BsCompass,
	BsFilm,
	BsMoonStars,
	BsGlobe2,
	BsHeart,
	BsHourglassSplit,
	BsPalette,
	BsPencil,
} from 'react-icons/bs'

const ICONS: Record<string, IconType> = {
	'first-reel': BsFilm,
	regular: BsCameraReels,
	cinephile: BsAward,
	marathoner: BsHourglassSplit,
	heartfelt: BsHeart,
	'horror-addict': BsMoonStars,
	'genre-hopper': BsPalette,
	explorer: BsGlobe2,
	'time-traveller': BsCompass,
	'first-take': BsPencil,
	critic: BsBook,
	collector: BsCollection,
	'conversation-starter': BsChatQuote,
}

const SIZE = { sm: 44, md: 64 } as const

/**
 * A round medal. Unlocked ones are drawn in full; locked ones are dimmed, with a ring that fills as the
 * user gets closer, so the page also works as a to-do list.
 */
const AchievementBadge = ({ state, size = 'md', showLabel = true }: { state: AchievementState; size?: keyof typeof SIZE; showLabel?: boolean }) => {
	const Icon = ICONS[state.def.id] ?? BsAward
	const px = SIZE[size]
	const r = px / 2 - 2
	const c = 2 * Math.PI * r
	const progressText = state.unlocked ? 'Unlocked' : `${Math.floor(state.value)} of ${state.def.target}`

	return (
		<Tooltip label={`${state.def.description} ${progressText}.`} withArrow multiline width={220}>
			<div className="flex flex-col items-center text-center gap-2 min-w-0" aria-label={`${state.def.name}: ${state.def.description} ${progressText}.`} role="img">
				<div className="relative" style={{ width: px, height: px }}>
					<svg width={px} height={px} className="absolute inset-0" aria-hidden>
						<circle cx={px / 2} cy={px / 2} r={r} fill={state.unlocked ? 'var(--rr-raised)' : 'transparent'} stroke="var(--rr-line)" strokeWidth={2} />
						{!state.unlocked && state.ratio > 0 && (
							<circle
								cx={px / 2}
								cy={px / 2}
								r={r}
								fill="none"
								stroke="var(--rr-muted)"
								strokeWidth={2}
								strokeDasharray={`${c * state.ratio} ${c}`}
								transform={`rotate(-90 ${px / 2} ${px / 2})`}
								strokeLinecap="round"
							/>
						)}
						{state.unlocked && <circle cx={px / 2} cy={px / 2} r={r} fill="none" stroke="var(--rr-text)" strokeWidth={2} />}
					</svg>
					<div className="absolute inset-0 flex items-center justify-center" style={{ color: state.unlocked ? 'var(--rr-text)' : 'var(--rr-line)' }}>
						<Icon size={px * 0.38} aria-hidden />
					</div>
				</div>
				{showLabel && (
					<div className="min-w-0">
						<Text size="sm" fw={600} lineClamp={1} color={state.unlocked ? undefined : 'dimmed'}>
							{state.def.name}
						</Text>
						<Text size="xs" color="dimmed">
							{progressText}
						</Text>
					</div>
				)}
			</div>
		</Tooltip>
	)
}

export default AchievementBadge
