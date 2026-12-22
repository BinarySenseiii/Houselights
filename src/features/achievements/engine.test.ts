import { describe, expect, it } from 'vitest'
import { AchievementInput, challenges, levelFor, startOfWeek, summarize, xpForLevel } from './engine'

const movie = (over: Partial<AchievementInput['watched'][number]> = {}) => ({
	genres: ['Drama'],
	language: 'en',
	runtime: 120,
	year: 2010,
	watchedAt: null,
	...over,
})

const empty: AchievementInput = { watched: [], favorites: 0, reviews: [], collections: 0, discussions: 0 }

describe('levels', () => {
	it('asks 100 more XP for each level', () => {
		expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 100, 300, 600])
		expect(levelFor(0)).toEqual({ level: 1, xp: 0, into: 0, span: 100 })
		expect(levelFor(99).level).toBe(1)
		expect(levelFor(100)).toEqual({ level: 2, xp: 100, into: 0, span: 200 })
		expect(levelFor(650).level).toBe(4)
	})
})

describe('summarize', () => {
	it('starts everyone at level 1 with nothing unlocked', () => {
		const s = summarize(empty)
		expect(s.xp).toBe(0)
		expect(s.unlocked).toHaveLength(0)
		expect(s.level.level).toBe(1)
	})

	it('unlocks by thresholds and adds the achievement bonus to XP', () => {
		const input: AchievementInput = {
			...empty,
			watched: [movie({ genres: ['Horror'], language: 'ja', year: 1975 }), movie()],
			reviews: [{ createdAt: null }],
		}
		const s = summarize(input)
		const ids = s.unlocked.map(u => u.def.id)
		expect(ids).toEqual(expect.arrayContaining(['first-reel', 'first-take']))
		expect(ids).not.toContain('regular')
		// 2 movies (20) + 1 review (25) + 2 achievements (100)
		expect(s.xp).toBe(145)
		const explorer = s.states.find(x => x.def.id === 'explorer')!
		expect(explorer.value).toBe(2)
		expect(explorer.ratio).toBeCloseTo(0.2)
		expect(s.states.find(x => x.def.id === 'time-traveller')!.value).toBe(2)
	})

	it('counts whole hours watched', () => {
		const s = summarize({ ...empty, watched: Array.from({ length: 12 }, () => movie({ runtime: 121 })) })
		expect(s.states.find(x => x.def.id === 'marathoner')!.value).toBe(24)
	})
})

describe('challenges', () => {
	// A Wednesday.
	const now = new Date(2026, 11, 23, 12)

	it('weeks start on Monday', () => {
		expect(startOfWeek(now)).toEqual(new Date(2026, 11, 21))
	})

	it('counts only what happened inside the period', () => {
		const input: AchievementInput = {
			...empty,
			watched: [
				movie({ watchedAt: new Date(2026, 11, 22), genres: ['Western'], year: 1966 }),
				movie({ watchedAt: new Date(2026, 11, 20), genres: ['Drama'] }),
				movie({ watchedAt: new Date(2026, 10, 2), genres: ['Drama'] }),
			],
			reviews: [{ createdAt: new Date(2026, 11, 1) }],
		}
		const c = Object.fromEntries(challenges(input, now).map(x => [x.id, x]))
		expect(c['week-three'].value).toBe(1)
		expect(c['week-review'].done).toBe(false)
		expect(c['month-eight'].value).toBe(2)
		expect(c['month-new-genre'].done).toBe(true)
		expect(c['month-classic'].done).toBe(true)
		expect(c['week-three'].endsAt).toEqual(new Date(2026, 11, 28))
	})
})
