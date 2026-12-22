/**
 * Turns a sentence like "a psychological thriller with an unexpected ending, released after 2015" into
 * TMDB discover filters, and records what it understood so the page can say so. It recognises genres,
 * moods, years and decades, runtime, language, how well-liked a film is, and story elements that TMDB tags
 * as keywords. Anything it doesn't recognise is left out rather than guessed at.
 */

export interface Understood {
	kind: 'genre' | 'year' | 'runtime' | 'language' | 'quality' | 'keyword'
	label: string
}

export interface Interpretation {
	genres: number[]
	/** Story elements; each lists the TMDB keyword names resolved to ids with /search/keyword before searching. */
	keywords: { label: string; names: string[] }[]
	yearFrom: number | null
	yearTo: number | null
	runtimeMin: number | null
	runtimeMax: number | null
	language: string | null
	minRating: number | null
	minVotes: number
	maxVotes: number | null
	sort: 'popularity.desc' | 'vote_average.desc' | 'primary_release_date.desc'
	understood: Understood[]
}

/** TMDB movie genre ids. */
const G = {
	action: 28,
	adventure: 12,
	animation: 16,
	comedy: 35,
	crime: 80,
	documentary: 99,
	drama: 18,
	family: 10751,
	fantasy: 14,
	history: 36,
	horror: 27,
	music: 10402,
	mystery: 9648,
	romance: 10749,
	scifi: 878,
	thriller: 53,
	war: 10752,
	western: 37,
} as const

export const GENRE_NAMES: Record<number, string> = {
	28: 'Action',
	12: 'Adventure',
	16: 'Animation',
	35: 'Comedy',
	80: 'Crime',
	99: 'Documentary',
	18: 'Drama',
	10751: 'Family',
	14: 'Fantasy',
	36: 'History',
	27: 'Horror',
	10402: 'Music',
	9648: 'Mystery',
	10749: 'Romance',
	878: 'Science Fiction',
	53: 'Thriller',
	10752: 'War',
	37: 'Western',
}

/** Words and phrases for each genre. Longer phrases are matched first. */
const GENRE_WORDS: [RegExp, number[]][] = [
	[/\brom-?coms?\b|\bromantic comed(y|ies)\b/, [G.romance, G.comedy]],
	[/\bsci[- ]?fi\b|\bscience[- ]fiction\b/, [G.scifi]],
	[/\bthrillers?\b|\bsuspense(ful)?\b/, [G.thriller]],
	[/\bhorror\b|\bscary\b|\bfrightening\b/, [G.horror]],
	[/\bcomed(y|ies)\b|\bfunny\b|\bhilarious\b/, [G.comedy]],
	[/\bdramas?\b|\bdramatic\b/, [G.drama]],
	[/\baction\b/, [G.action]],
	[/\badventures?\b/, [G.adventure]],
	[/\banimated\b|\banimation\b|\bcartoons?\b|\banime\b/, [G.animation]],
	[/\bcrime\b|\bgangsters?\b|\bmob\b|\bmafia\b/, [G.crime]],
	[/\bdocumentar(y|ies)\b|\bdocs?\b/, [G.documentary]],
	[/\bfamily\b|\bkids?\b|\bchildren'?s?\b/, [G.family]],
	[/\bfantasy\b|\bmagical\b/, [G.fantasy]],
	[/\bhistor(y|ical)\b|\bperiod piece\b/, [G.history]],
	[/\bmusicals?\b|\bmusic\b/, [G.music]],
	[/\bmyster(y|ies)\b|\bwhodunn?its?\b/, [G.mystery]],
	[/\bromance\b|\bromantic\b|\blove stor(y|ies)\b/, [G.romance]],
	[/\bwar\b/, [G.war]],
	[/\bwesterns?\b|\bcowboys?\b/, [G.western]],
]

/** Story elements, as the TMDB keyword names that tag them (any one of them counts). */
const KEYWORDS: [RegExp, string[], string][] = [
	[/\b(unexpected|twist|surprise|shock(ing)?) ending\b|\bplot twists?\b|\btwisty\b|\bends? with a twist\b/, ['plot twist', 'twist ending', 'surprise ending'], 'Twist ending'],
	[/\bpsychological\b/, ['psychological thriller', 'psychological'], 'Psychological'],
	[/\btime[- ]travel(l?ing)?\b/, ['time travel'], 'Time travel'],
	[/\bheists?\b|\brobber(y|ies)\b/, ['heist', 'bank robbery'], 'Heist'],
	[/\bzombies?\b/, ['zombie', 'zombie apocalypse'], 'Zombies'],
	[/\bserial killers?\b/, ['serial killer'], 'Serial killer'],
	[/\b(based on|from) a? ?true stor(y|ies)\b|\breal events\b/, ['based on true story', 'biography'], 'Based on a true story'],
	[/\bdystopi(a|an)\b/, ['dystopia'], 'Dystopia'],
	[/\bpost-?apocalyptic\b|\bapocalypse\b/, ['post-apocalyptic future', 'apocalypse'], 'Post-apocalyptic'],
	[/\brevenge\b|\bvengeance\b/, ['revenge'], 'Revenge'],
	[/\bcoming[- ]of[- ]age\b/, ['coming of age'], 'Coming of age'],
	[/\broad trips?\b/, ['road trip'], 'Road trip'],
	[/\bsurviv(al|e)\b/, ['survival'], 'Survival'],
	[/\bartificial intelligence\b|\b(an )?ai\b|\brobots?\b/, ['artificial intelligence (a.i.)'], 'Artificial intelligence'],
	[/\bspace\b|\bastronauts?\b/, ['outer space'], 'Space'],
	[/\bhigh school\b/, ['high school'], 'High school'],
	[/\bsmall town\b/, ['small town'], 'Small town'],
	[/\bvampires?\b/, ['vampire'], 'Vampires'],
	[/\bghosts?\b|\bhaunted\b/, ['ghost', 'haunted house'], 'Ghosts'],
	[/\bsuperheroe?s?\b/, ['superhero'], 'Superheroes'],
	[/\bsports?\b/, ['sport'], 'Sports'],
	[/\bcourtroom\b|\blegal drama\b/, ['courtroom'], 'Courtroom'],
	[/\bspy\b|\bespionage\b|\bspies\b/, ['spy', 'espionage'], 'Spies'],
	[/\bmind[- ]?bending\b|\bmind[- ]?blowing\b|\bsurreal\b/, ['surrealism', 'mind bending'], 'Mind-bending'],
]

const LANGUAGES: [RegExp, string, string][] = [
	[/\bkorean\b/, 'ko', 'Korean'],
	[/\bjapanese\b/, 'ja', 'Japanese'],
	[/\bfrench\b/, 'fr', 'French'],
	[/\bspanish\b/, 'es', 'Spanish'],
	[/\bitalian\b/, 'it', 'Italian'],
	[/\bgerman\b/, 'de', 'German'],
	[/\bhindi\b|\bbollywood\b/, 'hi', 'Hindi'],
	[/\bchinese\b|\bmandarin\b/, 'zh', 'Chinese'],
	[/\bcantonese\b/, 'cn', 'Cantonese'],
	[/\bdanish\b/, 'da', 'Danish'],
	[/\bswedish\b/, 'sv', 'Swedish'],
	[/\bportuguese\b|\bbrazilian\b/, 'pt', 'Portuguese'],
	[/\bturkish\b/, 'tr', 'Turkish'],
	[/\bpersian\b|\biranian\b|\bfarsi\b/, 'fa', 'Persian'],
	[/\burdu\b/, 'ur', 'Urdu'],
	[/\btamil\b/, 'ta', 'Tamil'],
	[/\btelugu\b/, 'te', 'Telugu'],
]

const fullYear = (two: string) => {
	const n = Number(two)
	return n <= 30 ? 2000 + n : 1900 + n
}

export const interpret = (text: string, now = new Date()): Interpretation => {
	const t = ` ${text.toLowerCase().replace(/[’']/g, "'")} `
	const thisYear = now.getFullYear()
	const out: Interpretation = {
		genres: [],
		keywords: [],
		yearFrom: null,
		yearTo: null,
		runtimeMin: null,
		runtimeMax: null,
		language: null,
		// A recommendation should be worth watching, so poorly rated films are left out unless asked for.
		minRating: 6,
		minVotes: 150,
		maxVotes: null,
		sort: 'popularity.desc',
		understood: [],
	}
	const say = (kind: Understood['kind'], label: string) => out.understood.push({ kind, label })

	for (const [re, ids] of GENRE_WORDS) {
		if (re.test(t)) ids.forEach(id => !out.genres.includes(id) && out.genres.push(id))
	}
	for (const [re, names, label] of KEYWORDS) {
		if (re.test(t) && !out.keywords.some(k => k.label === label)) {
			out.keywords.push({ label, names })
			say('keyword', label)
		}
	}
	// "Psychological" alongside other story elements narrows too far; the thriller genre already carries it.
	if (out.keywords.some(k => k.label === 'Psychological') && out.genres.includes(G.thriller) && out.keywords.length > 1) {
		out.keywords = out.keywords.filter(k => k.label !== 'Psychological')
		out.understood = out.understood.filter(u => u.label !== 'Psychological')
	}
	out.genres.forEach(id => say('genre', GENRE_NAMES[id]))

	// Years and decades.
	const between = /\bbetween (\d{4}) and (\d{4})\b/.exec(t)
	const after = /\b(?:after|since|post|from) (\d{4})\b|\b(\d{4}) (?:or|and) (?:later|after|newer)\b/.exec(t)
	const before = /\b(?:before|pre|older than|until) (\d{4})\b|\b(\d{4}) (?:or|and) (?:earlier|before|older)\b/.exec(t)
	const decade = /\b(?:the )?(?:(19|20)(\d)0'?s|'?(\d)0'?s)\b/.exec(t)
	if (between) {
		out.yearFrom = Number(between[1])
		out.yearTo = Number(between[2])
		say('year', `${out.yearFrom}–${out.yearTo}`)
	} else {
		if (after) {
			const y = Number(after[1] ?? after[2])
			out.yearFrom = /\bafter\b|\bpost\b/.test(after[0]) ? y + 1 : y
			say('year', `${/\bafter\b|\bpost\b/.test(after[0]) ? 'After' : 'From'} ${y}`)
		}
		if (before) {
			const y = Number(before[1] ?? before[2])
			out.yearTo = /\bbefore\b|\bpre\b|\bolder than\b/.test(before[0]) ? y - 1 : y
			say('year', `Before ${/\bbefore\b|\bpre\b|\bolder than\b/.test(before[0]) ? y : y + 1}`)
		}
		if (!after && !before && decade) {
			const start = decade[1] ? Number(`${decade[1]}${decade[2]}0`) : fullYear(`${decade[3]}0`)
			out.yearFrom = start
			out.yearTo = start + 9
			say('year', `${start}s`)
		}
	}
	if (out.yearFrom === null && out.yearTo === null) {
		if (/\b(recent|new|latest|newer)\b/.test(t)) {
			out.yearFrom = thisYear - 3
			say('year', `From ${thisYear - 3}`)
		} else if (/\b(classic|old|vintage|golden age)\b/.test(t)) {
			out.yearTo = 1979
			say('year', 'Before 1980')
		}
	}

	// Runtime.
	const underMin = /\b(?:under|less than|shorter than|no more than|max(?:imum)?) (\d{2,3}) ?(?:min|mins|minutes)\b/.exec(t)
	const underHours = /\b(?:under|less than|shorter than) (\d(?:\.\d)?|two|three) ?(?:hours?|hrs?)\b/.exec(t)
	if (underMin) {
		out.runtimeMax = Number(underMin[1])
		say('runtime', `Under ${out.runtimeMax} min`)
	} else if (underHours) {
		const n = underHours[1] === 'two' ? 2 : underHours[1] === 'three' ? 3 : Number(underHours[1])
		out.runtimeMax = Math.round(n * 60)
		say('runtime', `Under ${n} ${n === 1 ? 'hour' : 'hours'}`)
	} else if (/\bshort\b|\bquick\b/.test(t)) {
		out.runtimeMax = 100
		say('runtime', 'Under 100 min')
	} else if (/\blong\b|\bepic\b/.test(t)) {
		out.runtimeMin = 150
		say('runtime', 'Over 2½ hours')
	}

	// Language.
	for (const [re, code, label] of LANGUAGES) {
		if (re.test(t)) {
			out.language = code
			say('language', label)
			break
		}
	}

	// How well-liked.
	if (/\b(hidden gems?|underrated|under the radar|lesser[- ]known|obscure)\b/.test(t)) {
		out.minRating = 7
		out.minVotes = 80
		out.maxVotes = 1500
		out.sort = 'vote_average.desc'
		say('quality', 'Hidden gems')
	} else if (/\b(best|acclaimed|masterpieces?|great|top[- ]rated|highly[- ]rated|must[- ]see|excellent)\b/.test(t)) {
		out.minRating = 7.5
		out.minVotes = 1000
		out.sort = 'vote_average.desc'
		say('quality', 'Highly rated')
	} else if (/\b(good|decent|well[- ]reviewed)\b/.test(t)) {
		out.minRating = 6.5
		say('quality', 'Well reviewed')
	}

	return out
}

/**
 * TMDB /discover/movie parameters. `keywordGroups` holds the resolved ids for each story element: ids within a
 * group are alternatives (OR), and every group must match (AND).
 */
export const toDiscoverParams = (i: Interpretation, keywordGroups: number[][], page = 1, today = new Date()) => {
	const params: Record<string, string | number | boolean> = {
		page,
		include_adult: false,
		sort_by: i.sort,
		'vote_count.gte': i.minVotes,
		// Nothing unreleased: a recommendation should be something you can watch.
		'primary_release_date.lte': today.toISOString().slice(0, 10),
	}
	if (i.genres.length) params.with_genres = i.genres.join(',')
	const groups = keywordGroups.filter(g => g.length)
	if (groups.length) params.with_keywords = groups.map(g => g.join('|')).join(',')
	if (i.yearFrom) params['primary_release_date.gte'] = `${i.yearFrom}-01-01`
	// ISO dates compare as strings; keep whichever end is earlier.
	if (i.yearTo && `${i.yearTo}-12-31` < (params['primary_release_date.lte'] as string)) params['primary_release_date.lte'] = `${i.yearTo}-12-31`
	if (i.runtimeMin) params['with_runtime.gte'] = i.runtimeMin
	if (i.runtimeMax) params['with_runtime.lte'] = i.runtimeMax
	if (i.language) params.with_original_language = i.language
	if (i.minRating) params['vote_average.gte'] = i.minRating
	if (i.maxVotes) params['vote_count.lte'] = i.maxVotes
	return params
}

export interface ResultLike {
	genre_ids?: number[]
	release_date?: string
	vote_average?: number
	vote_count?: number
	original_language?: string
}

/** Why a result matches, in a few plain words built from the filters it passed. */
export const explain = (movie: ResultLike, i: Interpretation, keywordLabels: string[]) => {
	const parts: string[] = []
	const genres = (movie.genre_ids ?? []).filter(id => i.genres.includes(id)).map(id => GENRE_NAMES[id]).filter(Boolean)
	if (genres.length) parts.push(genres.join(' and '))
	if (keywordLabels.length) parts.push(`tagged ${keywordLabels.map(k => k.toLowerCase()).join(', ')}`)
	const year = movie.release_date?.slice(0, 4)
	if (year && (i.yearFrom || i.yearTo)) parts.push(`released ${year}`)
	if (i.language) {
		const label = i.understood.find(u => u.kind === 'language')?.label
		if (label) parts.push(`in ${label}`)
	}
	if (movie.vote_count && movie.vote_average) parts.push(`rated ${movie.vote_average.toFixed(1)} by ${movie.vote_count.toLocaleString()} TMDB users`)
	return parts.join(' · ')
}
