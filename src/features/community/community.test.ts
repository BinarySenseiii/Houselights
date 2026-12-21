import { describe, expect, it } from 'vitest'
import { chunk, mergeFeed, suggestActors } from '../social/feed'
import { extractMentions, segmentMentions } from './mentions'
import { cleanPollOptions, tallyPoll, validateDiscussion } from './poll'

describe('mentions', () => {
	it('finds usernames, lowercased and de-duplicated, and ignores emails', () => {
		expect(extractMentions('Hey @Faisal_T and @neo, also @faisal_t again. mail me at a@b.com')).toEqual(['faisal_t', 'neo'])
		expect(extractMentions('@ab is too short, @this_name_is_way_too_long_x too long')).toEqual([])
	})
	it('splits text around mentions without losing characters', () => {
		const text = 'Agree with @neo! (@trinity)'
		const segments = segmentMentions(text)
		expect(segments.map(s => s.value).join('')).toBe(text)
		expect(segments.filter(s => s.type === 'mention').map(s => (s as { username: string }).username)).toEqual(['neo', 'trinity'])
	})
})

describe('polls', () => {
	it('gives whole percentages that add up to 100', () => {
		const r = tallyPoll(['a', 'b', 'c'], [1, 1, 1])
		expect(r.reduce((s, x) => s + x.percent, 0)).toBe(100)
		expect(tallyPoll(['a', 'b'], [3, 1]).map(x => x.percent)).toEqual([75, 25])
		expect(tallyPoll(['a', 'b'], [0, 0]).map(x => x.percent)).toEqual([0, 0])
	})
	it('cleans options and enforces 2 to 6', () => {
		expect(cleanPollOptions([' Yes ', 'yes', 'No', '']).options).toEqual(['Yes', 'No'])
		expect(cleanPollOptions(['Only']).error).not.toBeNull()
		expect(cleanPollOptions(['1', '2', '3', '4', '5', '6', '7']).error).not.toBeNull()
	})
	it('validates title and body', () => {
		expect(validateDiscussion('Hi', 'x')?.field).toBe('title')
		expect(validateDiscussion('Best Nolan film?', '  ')?.field).toBe('body')
		expect(validateDiscussion('Best Nolan film?', 'Go.')).toBeNull()
	})
})

describe('feed', () => {
	const at = (ms: number) => ({ toMillis: () => ms })
	it('chunks lists for Firestore in queries', () => {
		expect(chunk(Array.from({ length: 65 }, (_, i) => i)).map(c => c.length)).toEqual([30, 30, 5])
	})
	it('merges newest first, without duplicates or blocked people', () => {
		const a = [
			{ id: '1', actorUid: 'x', createdAt: at(10) },
			{ id: '2', actorUid: 'blocked', createdAt: at(30) },
		]
		const b = [
			{ id: '3', actorUid: 'y', createdAt: at(20) },
			{ id: '1', actorUid: 'x', createdAt: at(10) },
		]
		expect(mergeFeed([a, b], new Set(['blocked'])).map(i => i.id)).toEqual(['3', '1'])
	})
	it('suggests each active person once, skipping excluded ones', () => {
		const items = [{ actorUid: 'me' }, { actorUid: 'a' }, { actorUid: 'a' }, { actorUid: 'b' }]
		expect(suggestActors(items, new Set(['me'])).map(i => i.actorUid)).toEqual(['a', 'b'])
	})
})
