import { GifMedia, StickerMedia, stickerLabel } from '@/features/nights/chatMedia'
import { useReducedMotion } from '@mantine/hooks'
import React, { useEffect, useRef, useState } from 'react'
import { BsPlayFill } from 'react-icons/bs'

const fit = (w: number, h: number, maxW: number, maxH: number) => {
	const scale = Math.min(1, maxW / w, maxH / h)
	return { width: Math.round(w * scale), height: Math.round(h * scale) }
}

export const StickerView = ({ sticker }: { sticker: StickerMedia }) => {
	const size = fit(sticker.width, sticker.height, 112, 112)
	return (
		// eslint-disable-next-line @next/next/no-img-element
		<img src={sticker.url} alt={stickerLabel(sticker.alt)} width={size.width} height={size.height} loading="lazy" className="mt-1 block" style={{ maxWidth: '100%', height: 'auto' }} />
	)
}

/**
 * A GIF, played as a muted looping MP4 (much lighter than a GIF file). It pauses while scrolled out of view,
 * and with reduced motion it waits for a click.
 */
export const GifView = ({ gif }: { gif: GifMedia }) => {
	const reduced = useReducedMotion()
	const video = useRef<HTMLVideoElement>(null)
	const [visible, setVisible] = useState(false)
	const [started, setStarted] = useState(false)
	const [failed, setFailed] = useState(false)
	const size = fit(gif.width, gif.height, 240, 220)
	const autoplay = !reduced || started

	useEffect(() => {
		const el = video.current
		if (!el) return
		const io = new IntersectionObserver(entries => setVisible(entries.some(e => e.isIntersecting)), { rootMargin: '80px' })
		io.observe(el)
		return () => io.disconnect()
	}, [failed])

	useEffect(() => {
		const el = video.current
		if (!el) return
		if (visible && autoplay) el.play().catch(() => undefined)
		else el.pause()
	}, [visible, autoplay])

	const box = { width: size.width, maxWidth: '100%', aspectRatio: `${gif.width} / ${gif.height}` }
	const label = gif.alt ? `GIF: ${gif.alt}` : 'GIF'

	if (failed)
		return (
			// eslint-disable-next-line @next/next/no-img-element
			<img src={reduced && !started ? gif.still : gif.webp} alt={label} loading="lazy" className="mt-1 block rounded-lg object-cover" style={box} />
		)

	return (
		<div className="relative mt-1 overflow-hidden rounded-lg" style={{ ...box, background: 'var(--rr-raised)' }}>
			<video
				ref={video}
				src={gif.mp4}
				poster={gif.still}
				muted
				loop
				playsInline
				preload="metadata"
				aria-label={label}
				className="block h-full w-full object-cover"
				onError={() => setFailed(true)}
			/>
			{reduced && !started && (
				<button
					type="button"
					onClick={() => setStarted(true)}
					className="absolute inset-0 flex items-center justify-center bg-black/30 text-white"
					aria-label={`Play ${label}`}
				>
					<BsPlayFill size={32} />
				</button>
			)}
			<span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/55 px-1 text-[10px] font-bold leading-4 text-white">GIF</span>
		</div>
	)
}
