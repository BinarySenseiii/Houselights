import { createHash } from 'crypto'

export type KlipyType = 'gifs' | 'stickers'

export interface KlipyResult {
	id: string
	title: string
	width: number
	height: number
	preview: string
	webp: string
	mp4: string
	still: string
}

export interface KlipyPage {
	items: KlipyResult[]
	nextPage: number | null
}

interface KlipyFile {
	url?: string
	width?: number
	height?: number
}
type KlipySize = Partial<Record<'gif' | 'webp' | 'jpg' | 'png' | 'mp4' | 'webm', KlipyFile>>
interface KlipyItem {
	id?: number | string
	slug?: string
	title?: string
	type?: string
	file?: Partial<Record<'hd' | 'md' | 'sm' | 'xs', KlipySize>>
}

const BASE = 'https://api.klipy.com/api/v1'
export const PER_PAGE = 24
const MEDIA_HOST = 'https://static.klipy.com/'

const urlOf = (f?: KlipyFile) => (f?.url && f.url.startsWith(MEDIA_HOST) && f.url.length <= 500 ? f.url : '')

export const toResult = (item: KlipyItem, type: KlipyType): KlipyResult | null => {
	if (!item || item.type === 'ad' || !item.file) return null
	const { hd, md, sm, xs } = item.file
	const show = md ?? sm ?? hd ?? xs
	const small = sm ?? xs ?? md ?? hd
	const webp = urlOf(show?.webp) || urlOf(show?.gif)
	const preview = urlOf(small?.webp) || urlOf(small?.gif) || webp
	const mp4 = type === 'gifs' ? urlOf(show?.mp4) || urlOf(small?.mp4) : ''
	const still = urlOf(show?.jpg) || urlOf(small?.jpg) || urlOf(show?.png) || webp
	const size = show?.webp ?? show?.gif ?? show?.mp4
	const width = Math.round(Number(size?.width) || 0)
	const height = Math.round(Number(size?.height) || 0)
	if (!webp || !preview || (type === 'gifs' && !mp4) || width <= 0 || height <= 0 || width > 4096 || height > 4096)
		return null
	return {
		id: String(item.slug ?? item.id ?? webp),
		title: String(item.title ?? '').slice(0, 100),
		width,
		height,
		preview,
		webp,
		mp4,
		still,
	}
}

export const customerId = (uid: string) => createHash('sha256').update(`reelriot:${uid}`).digest('hex').slice(0, 32)

export class KlipyError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message)
	}
}

export const searchKlipy = async (opts: {
	key: string
	type: KlipyType
	q: string
	page: number
	uid: string
}): Promise<KlipyPage> => {
	const q = opts.q.trim().slice(0, 50)
	const params = new URLSearchParams({
		page: String(opts.page),
		per_page: String(PER_PAGE),
		customer_id: customerId(opts.uid),
		content_filter: 'medium',
	})
	if (q) params.set('q', q)
	const url = `${BASE}/${encodeURIComponent(opts.key)}/${opts.type}/${q ? 'search' : 'trending'}?${params}`

	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), 6000)
	try {
		const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
		if (res.status === 429) throw new KlipyError(429, 'rate-limited')
		if (!res.ok) throw new KlipyError(502, `klipy-${res.status}`)
		const body = (await res.json()) as {
			result?: boolean
			data?: { data?: KlipyItem[]; has_next?: boolean; current_page?: number }
		}
		const list = Array.isArray(body.data?.data) ? body.data!.data! : []
		const items = list.map(i => toResult(i, opts.type)).filter((r): r is KlipyResult => r !== null)
		const hasNext = body.data?.has_next ?? list.length >= PER_PAGE
		return { items, nextPage: hasNext ? opts.page + 1 : null }
	} catch (err) {
		if (err instanceof KlipyError) throw err
		throw new KlipyError(502, 'klipy-unreachable')
	} finally {
		clearTimeout(timer)
	}
}
