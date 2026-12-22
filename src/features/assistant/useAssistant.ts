import { getTmdbData } from '@/api/client'
import { ITmdbList } from '@/types/movie-types'
import { useQuery } from '@tanstack/react-query'
import ms from 'ms'
import { Interpretation, interpret, toDiscoverParams } from './interpret'

/**
 * TMDB keyword ids for one story element. Each name counts only on an exact match, so a loose search result
 * never narrows the list by accident; if none of the names match exactly, the first result for the first name is used.
 */
const resolveGroup = async (names: string[]) => {
	const lists = await Promise.all(
		names.map(name => getTmdbData<{ results: { id: number; name: string }[] }>('/search/keyword', { params: { query: name } }).then(r => ({ name, results: r.results }))),
	)
	const exact = lists.flatMap(({ name, results }) => results.filter(r => r.name.toLowerCase() === name.toLowerCase()).map(r => r.id))
	if (exact.length) return Array.from(new Set(exact))
	const first = lists[0]?.results[0]
	return first ? [first.id] : []
}

export interface AssistantResult {
	interpretation: Interpretation
	/** What had to be loosened to find anything, in the order it was tried. */
	relaxed: string[]
	keywordLabels: string[]
	results: ITmdbList['results']
}

/**
 * Looks for movies matching everything understood. If nothing does, it loosens one thing at a time (story
 * keywords, then rating, then runtime) and reports what it dropped, rather than silently returning less.
 */
const run = async (text: string): Promise<AssistantResult> => {
	const interpretation = interpret(text)
	const groups = await Promise.all(interpretation.keywords.map(k => resolveGroup(k.names)))
	const matched = interpretation.keywords.filter((_, i) => groups[i].length).map(k => k.label)
	const hasKeywords = groups.some(g => g.length)

	type Attempt = { relaxed: string[]; i: Interpretation; groups: number[][] }
	const attempts: Attempt[] = [{ relaxed: [], i: interpretation, groups }]
	const last = () => attempts[attempts.length - 1]
	if (hasKeywords) attempts.push({ relaxed: ['story keywords'], i: interpretation, groups: [] })
	if (interpretation.minRating)
		attempts.push({ relaxed: [...last().relaxed, 'rating'], i: { ...interpretation, minRating: null, maxVotes: null, minVotes: 50, sort: 'popularity.desc' }, groups: [] })
	if (interpretation.runtimeMax || interpretation.runtimeMin)
		attempts.push({ relaxed: [...last().relaxed, 'runtime'], i: { ...last().i, runtimeMax: null, runtimeMin: null }, groups: [] })

	for (const attempt of attempts) {
		const list = await getTmdbData<ITmdbList>('/discover/movie', { params: toDiscoverParams(attempt.i, attempt.groups) })
		const results = list.results.filter(r => r.poster_path)
		if (results.length || attempt === attempts[attempts.length - 1]) {
			return {
				interpretation,
				relaxed: attempt.relaxed,
				keywordLabels: attempt.groups.some(g => g.length) ? matched : [],
				results: results.slice(0, 20),
			}
		}
	}
	return { interpretation, relaxed: [], keywordLabels: [], results: [] }
}

export const useAssistant = (text: string) =>
	useQuery({
		queryKey: ['assistant', text],
		queryFn: () => run(text),
		enabled: text.trim().length > 0,
		staleTime: ms('30m'),
	})
