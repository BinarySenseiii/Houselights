export type MessageKind = 'text' | 'sticker' | 'gif' | 'voice'

export interface StickerMedia {
	source: 'noto' | 'klipy'
	url: string
	width: number
	height: number
	alt: string
}

export interface GifMedia {
	mp4: string
	webp: string
	still: string
	width: number
	height: number
	alt: string
}

export interface VoiceMedia {
	voiceId: string
	duration: number
	wave: number[]
	mime: string
}

export const VOICE_MAX_SECONDS = 120
export const VOICE_MAX_BYTES = 900_000
export const VOICE_MIN_SECONDS = 0.5
export const WAVE_BARS = 40
export const WAVE_MAX = 15

export interface StickerPackItem {
	codepoint: string
	name: string
}

export interface StickerCategory {
	id: string
	label: string
	items: StickerPackItem[]
}

const pack = (list: string) =>
	list
		.trim()
		.split(/\s+/)
		.map(entry => {
			const [codepoint, name] = entry.split(':')
			return { codepoint, name: name.replace(/-/g, ' ') }
		})

export const STICKER_PACK: StickerCategory[] = [
	{
		id: 'reactions',
		label: 'Reactions',
		items: pack(`
			1f602:joy 1f923:rolling-on-the-floor 1f60d:heart-eyes 1f929:star-struck 1f631:screaming 1f628:scared
			1f632:astonished 1f92f:mind-blown 1f62d:loudly-crying 1f622:crying 1f914:thinking 1f928:raised-eyebrow
			1fae3:peeking 1f92b:shushing 1f634:sleeping 1f971:yawning 1f612:unamused 1f62c:grimacing
			1f97a:pleading 1f917:hugging 1f973:partying 1f60e:cool 1f92a:zany 1fae0:melting
			1f621:rage 1f620:angry 1f610:neutral 1f600:smile 1f480:skull 1f47b:ghost
			1f921:clown 1f47d:alien
		`),
	},
	{
		id: 'gestures',
		label: 'Gestures',
		items: pack(`
			1f44f:clap 1f44d:thumbs-up 1f44e:thumbs-down 1f44b:wave 1f64c:raising-hands 1f64f:folded-hands
			1f4aa:muscle 1f44c:ok 270c_fe0f:victory 1f440:eyes 1f91e:crossed-fingers 261d_fe0f:index-finger
			1f919:call-me 1f91d:handshake 1faf6:heart-hands 1fae1:salute
		`),
	},
	{
		id: 'movie-night',
		label: 'Movie night',
		items: pack(`
			1f37f:popcorn 1f3ac:clapper-board 1f39f_fe0f:tickets 1f3c6:trophy 2b50:star 1f31f:glowing-star
			2728:sparkles 1f525:fire 1f4af:hundred 1f4a5:boom 1f389:party-popper 1f38a:confetti
			1f388:balloon 1f680:rocket 1f451:crown 1f48e:gem 1f4a3:bomb 1f355:pizza
			231b:hourglass 23f0:alarm-clock 1f4a1:light-bulb 1f3b6:music 26a0_fe0f:warning 2705:check
			274c:cross 2753:question
		`),
	},
	{
		id: 'love',
		label: 'Hearts',
		items: pack(`
			2764_fe0f:red-heart 1f496:sparkling-heart 1f493:beating-heart 1f495:two-hearts 1f9e1:orange-heart
			1f49c:purple-heart 1f494:broken-heart 1f48b:kiss
		`),
	},
]

const NOTO_BASE = 'https://fonts.gstatic.com/s/e/notoemoji/latest'

export const notoUrl = (codepoint: string, ext: 'webp' | 'gif' = 'webp') => `${NOTO_BASE}/${codepoint}/512.${ext}`

export const notoSticker = (item: StickerPackItem): StickerMedia => ({
	source: 'noto',
	url: notoUrl(item.codepoint),
	width: 512,
	height: 512,
	alt: item.name,
})

export const stickerLabel = (alt: string) => {
	const name = alt.trim()
	if (!name) return 'Sticker'
	return /\bstickers?$/i.test(name) ? name : `${name} sticker`
}

const NOTO_URL = /^https:\/\/fonts\.gstatic\.com\/s\/e\/notoemoji\/latest\/[0-9a-f_]+\/512\.(webp|gif)$/
const KLIPY_URL = /^https:\/\/static\.klipy\.com\/[A-Za-z0-9._\-/]+\.(gif|webp|jpg|jpeg|png|mp4|webm)$/

export const isNotoUrl = (url: string) => NOTO_URL.test(url)
export const isKlipyUrl = (url: string) => url.length <= 500 && KLIPY_URL.test(url)
export const isStickerUrl = (url: string) => isNotoUrl(url) || isKlipyUrl(url)

export const formatDuration = (seconds: number) => {
	const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const RECORDER_TYPES = [
	'audio/webm;codecs=opus',
	'audio/webm',
	'audio/mp4;codecs=mp4a.40.2',
	'audio/mp4',
	'audio/ogg;codecs=opus',
]

export const pickRecorderMime = (isSupported: (type: string) => boolean) =>
	RECORDER_TYPES.find(t => isSupported(t)) ?? ''

const VOICE_MIME = /^audio\/(webm|mp4|ogg|aac|mpeg)(;[a-z0-9=.,\- ]*)?$/i
export const isVoiceMime = (mime: string) => mime.length <= 60 && VOICE_MIME.test(mime)

export const toWave = (levels: number[], bars = WAVE_BARS): number[] => {
	if (levels.length === 0) return Array(bars).fill(1)
	const averages = Array.from({ length: bars }, (_, i) => {
		const from = Math.floor((i * levels.length) / bars)
		const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / bars))
		const slice = levels.slice(from, Math.min(to, levels.length))
		return slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : 0
	})
	const peak = Math.max(...averages, 0.0001)
	return averages.map(avg => Math.max(1, Math.min(WAVE_MAX, Math.round((avg / peak) * WAVE_MAX))))
}

export const isValidWave = (wave: unknown): wave is number[] =>
	Array.isArray(wave) &&
	wave.length > 0 &&
	wave.length <= 64 &&
	wave.every(v => Number.isInteger(v) && v >= 0 && v <= WAVE_MAX)

export interface MessageLike {
	kind?: MessageKind
	body?: string
	voice?: { duration?: number } | null
}

export const kindOf = (m: MessageLike): MessageKind =>
	m.kind === 'sticker' || m.kind === 'gif' || m.kind === 'voice' ? m.kind : 'text'

export const messagePreview = (m: MessageLike) => {
	switch (kindOf(m)) {
		case 'sticker':
			return 'Sent a sticker'
		case 'gif':
			return 'Sent a GIF'
		case 'voice':
			return `Sent a voice note (${formatDuration(m.voice?.duration ?? 0)})`
		default:
			return String(m.body ?? '')
	}
}
