/**
 * next/image loader. TMDB already serves posters and backdrops at fixed widths, so instead of re-encoding
 * them this picks the smallest TMDB size at least as wide as requested. Other images pass through.
 */
const TMDB = /^https:\/\/image\.tmdb\.org\/t\/p\/[a-z0-9]+(\/.+)$/
const WIDTHS = [92, 154, 185, 300, 342, 500, 780, 1280] as const

export const tmdbWidthFor = (width: number) => WIDTHS.find(w => w >= width) ?? 'original'

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
	const match = TMDB.exec(src)
	if (!match) return src
	const size = tmdbWidthFor(width)
	return `https://image.tmdb.org/t/p/${size === 'original' ? 'original' : `w${size}`}${match[1]}`
}
