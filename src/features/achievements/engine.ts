/**
 * Achievements, XP and levels, worked out from a user's own records rather than stored. Without a server
 * nothing could stop someone writing their own XP, so every number here comes from data the security rules
 * already check: watched movies, reviews, collections and discussions. The same inputs
 * always give the same result, for the owner and for visitors to a public profile.
 */

export interface WatchedMovie {
	genres: string[]
	language: string
	runtime: number
	year: number | null
	watchedAt: Date | null
}

export interface DatedItem {
	createdAt: Date | null
}

export interface AchievementInput {
	watched: WatchedMovie[]
	favorites: number
	reviews: DatedItem[]
	collections: number
	discussions: number
}

export type AchievementGroup = 'Watching' | 'Range' | 'Community'

export interface AchievementDef {
	id: string
	name: string
	description: string
	group: AchievementGroup
	target: number
	value: (input: AchievementInput) => number
}

const decadeOf = (year: number | null) => (year ? Math.floor(year / 10) * 10 : null)
const distinct = <T,>(items: (T | null | undefined)[]) => new Set(items.filter((x): x is T => x !== null && x !== undefined && x !== '')).size
const genreCount = (input: AchievementInput, genre: string) => input.watched.filter(m => m.genres.includes(genre)).length
const hoursWatched = (input: AchievementInput) => Math.floor(input.watched.reduce((sum, m) => sum + (m.runtime || 0), 0) / 60)

export const ACHIEVEMENTS: AchievementDef[] = [
	{ id: 'first-reel', name: 'First reel', description: 'Mark your first movie as watched.', group: 'Watching', target: 1, value: i => i.watched.length },
	{ id: 'regular', name: 'Regular', description: 'Watch 25 movies.', group: 'Watching', target: 25, value: i => i.watched.length },
	{ id: 'cinephile', name: 'Cinephile', description: 'Watch 100 movies.', group: 'Watching', target: 100, value: i => i.watched.length },
	{ id: 'marathoner', name: 'Marathoner', description: 'Spend 24 hours watching movies.', group: 'Watching', target: 24, value: hoursWatched },
	{ id: 'heartfelt', name: 'Heartfelt', description: 'Add 10 movies to your favourites.', group: 'Watching', target: 10, value: i => i.favorites },
	{ id: 'horror-addict', name: 'Horror addict', description: 'Watch 20 horror movies.', group: 'Range', target: 20, value: i => genreCount(i, 'Horror') },
	{ id: 'genre-hopper', name: 'Genre hopper', description: 'Watch movies from 10 different genres.', group: 'Range', target: 10, value: i => distinct(i.watched.flatMap(m => m.genres)) },
	{ id: 'explorer', name: 'Explorer', description: 'Watch movies in 10 different languages.', group: 'Range', target: 10, value: i => distinct(i.watched.map(m => m.language)) },
	{ id: 'time-traveller', name: 'Time traveller', description: 'Watch movies from 6 different decades.', group: 'Range', target: 6, value: i => distinct(i.watched.map(m => decadeOf(m.year))) },
	{ id: 'first-take', name: 'First take', description: 'Write your first review.', group: 'Community', target: 1, value: i => i.reviews.length },
	{ id: 'critic', name: 'Critic', description: 'Write 25 reviews.', group: 'Community', target: 25, value: i => i.reviews.length },
	{ id: 'collector', name: 'Collector', description: 'Create 10 collections.', group: 'Community', target: 10, value: i => i.collections },
	{ id: 'conversation-starter', name: 'Conversation starter', description: 'Start 5 discussions.', group: 'Community', target: 5, value: i => i.discussions },
]

export interface AchievementState {
	def: AchievementDef
	value: number
	unlocked: boolean
	/** 0 to 1. */
	ratio: number
}

export const evaluate = (input: AchievementInput): AchievementState[] =>
	ACHIEVEMENTS.map(def => {
		const value = def.value(input)
		return { def, value, unlocked: value >= def.target, ratio: Math.min(1, value / def.target) }
	})

/** Points per thing done. Unlocking an achievement is worth a bonus on top. */
export const XP = {
	watched: 10,
	review: 25,
	collection: 15,
	discussion: 10,
	achievement: 50,
} as const

export interface XpLine {
	label: string
	count: number
	points: number
}

export const xpBreakdown = (input: AchievementInput, unlocked: number): XpLine[] => [
	{ label: 'Movies watched', count: input.watched.length, points: input.watched.length * XP.watched },
	{ label: 'Reviews', count: input.reviews.length, points: input.reviews.length * XP.review },
	{ label: 'Collections', count: input.collections, points: input.collections * XP.collection },
	{ label: 'Discussions', count: input.discussions, points: input.discussions * XP.discussion },
	{ label: 'Achievements', count: unlocked, points: unlocked * XP.achievement },
]

/** XP needed to reach a level: 0 for level 1, then 100, 300, 600 ... (each level asks 100 more than the last). */
export const xpForLevel = (level: number) => (50 * (level - 1) * level)

export interface Level {
	level: number
	xp: number
	/** XP earned inside the current level, and the size of the level. */
	into: number
	span: number
}

export const levelFor = (xp: number): Level => {
	let level = 1
	while (xpForLevel(level + 1) <= xp) level++
	const floor = xpForLevel(level)
	return { level, xp, into: xp - floor, span: xpForLevel(level + 1) - floor }
}

/** Monday 00:00 of the week containing `now`, in local time. */
export const startOfWeek = (now: Date) => {
	const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
	return d
}

export const startOfMonth = (now: Date) => new Date(now.getFullYear(), now.getMonth(), 1)

export interface Challenge {
	id: string
	period: 'week' | 'month'
	name: string
	description: string
	target: number
	value: number
	done: boolean
	endsAt: Date
}

const within = (d: Date | null, from: Date) => !!d && d >= from

/**
 * This week's and this month's challenges. They reset with the calendar and count only what happened inside
 * the period, so they can be checked from timestamps already on each record.
 */
export const challenges = (input: AchievementInput, now = new Date()): Challenge[] => {
	const week = startOfWeek(now)
	const month = startOfMonth(now)
	const weekEnd = new Date(week.getTime() + 7 * 86_400_000)
	const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)

	const watchedThisWeek = input.watched.filter(m => within(m.watchedAt, week))
	const watchedThisMonth = input.watched.filter(m => within(m.watchedAt, month))
	const earlierGenres = new Set(input.watched.filter(m => m.watchedAt && m.watchedAt < month).flatMap(m => m.genres))
	const newGenres = new Set(watchedThisMonth.flatMap(m => m.genres).filter(g => !earlierGenres.has(g)))
	const classics = watchedThisMonth.filter(m => m.year !== null && m.year < 1980)

	const make = (c: Omit<Challenge, 'done'>): Challenge => ({ ...c, value: Math.min(c.value, c.target), done: c.value >= c.target })
	return [
		make({ id: 'week-three', period: 'week', name: 'Three for the week', description: 'Watch 3 movies this week.', target: 3, value: watchedThisWeek.length, endsAt: weekEnd }),
		make({ id: 'week-review', period: 'week', name: 'Say something', description: 'Write a review this week.', target: 1, value: input.reviews.filter(r => within(r.createdAt, week)).length, endsAt: weekEnd }),
		make({ id: 'month-eight', period: 'month', name: 'Monthly eight', description: 'Watch 8 movies this month.', target: 8, value: watchedThisMonth.length, endsAt: monthEnd }),
		make({ id: 'month-new-genre', period: 'month', name: 'Something different', description: 'Watch a movie in a genre you hadn’t watched before this month.', target: 1, value: newGenres.size, endsAt: monthEnd }),
		make({ id: 'month-classic', period: 'month', name: 'Golden age', description: 'Watch a movie made before 1980 this month.', target: 1, value: classics.length, endsAt: monthEnd }),
	]
}

export interface Summary {
	states: AchievementState[]
	unlocked: AchievementState[]
	xp: number
	breakdown: XpLine[]
	level: Level
}

export const summarize = (input: AchievementInput): Summary => {
	const states = evaluate(input)
	const unlocked = states.filter(s => s.unlocked)
	const breakdown = xpBreakdown(input, unlocked.length)
	const xp = breakdown.reduce((sum, l) => sum + l.points, 0)
	return { states, unlocked, xp, breakdown, level: levelFor(xp) }
}
