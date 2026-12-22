import { describe, expect, it } from 'vitest'
import {
	STICKER_PACK,
	WAVE_BARS,
	formatDuration,
	isKlipyUrl,
	isStickerUrl,
	isValidWave,
	isVoiceMime,
	messagePreview,
	notoSticker,
	notoUrl,
	stickerLabel,
	pickRecorderMime,
	toWave,
} from './chat-media'

describe('sticker pack', () => {
	it('has no duplicate stickers and every URL passes the host check', () => {
		const all = STICKER_PACK.flatMap(c => c.items.map(i => i.codepoint))
		expect(new Set(all).size).toBe(all.length)
		for (const c of all) expect(isStickerUrl(notoUrl(c))).toBe(true)
	})

	it('builds a sticker with a readable name', () => {
		expect(notoSticker({ codepoint: '1f37f', name: 'popcorn' })).toEqual({
			source: 'noto',
			url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f37f/512.webp',
			width: 512,
			height: 512,
			alt: 'popcorn',
		})
	})
})

describe('media hosts', () => {
	it('accepts KLIPY media and rejects everything else', () => {
		expect(isKlipyUrl('https://static.klipy.com/ii/935d7ab9/14/af/MCCBoQlZ.mp4')).toBe(true)
		expect(isKlipyUrl('http://static.klipy.com/ii/a.mp4')).toBe(false)
		expect(isKlipyUrl('https://static.klipy.com.evil.example/a.gif')).toBe(false)
		expect(isKlipyUrl('https://example.com/static.klipy.com/a.gif')).toBe(false)
		expect(isKlipyUrl('https://static.klipy.com/a.gif?x=<script>')).toBe(false)
		expect(isStickerUrl('https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.webp')).toBe(true)
		expect(isStickerUrl('https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.svg')).toBe(false)
	})
})

describe('voice notes', () => {
	it('formats durations', () => {
		expect(formatDuration(0)).toBe('0:00')
		expect(formatDuration(7.9)).toBe('0:07')
		expect(formatDuration(65)).toBe('1:05')
		expect(formatDuration(120)).toBe('2:00')
		expect(formatDuration(Infinity)).toBe('0:00')
	})

	it('prefers Opus in WebM, then AAC for Safari', () => {
		expect(pickRecorderMime(t => t.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus')
		expect(pickRecorderMime(t => t === 'audio/mp4')).toBe('audio/mp4')
		expect(pickRecorderMime(() => false)).toBe('')
	})

	it('only accepts audio types', () => {
		expect(isVoiceMime('audio/webm;codecs=opus')).toBe(true)
		expect(isVoiceMime('audio/mp4')).toBe(true)
		expect(isVoiceMime('video/mp4')).toBe(false)
		expect(isVoiceMime('text/html')).toBe(false)
	})

	it('turns loudness samples into bars scaled to the loudest moment', () => {
		const wave = toWave([0, 0.1, 0.2, 0.4, 0.2, 0.1], 3)
		expect(wave).toEqual([3, 15, 8])
		expect(toWave([]).length).toBe(WAVE_BARS)
		expect(toWave(Array(500).fill(0.3)).every(v => v === 15)).toBe(true)
		expect(isValidWave(toWave(Array.from({ length: 300 }, (_, i) => (i % 17) / 17)))).toBe(true)
		expect(isValidWave([1, 2, 99])).toBe(false)
		expect(isValidWave([])).toBe(false)
	})
})

describe('previews', () => {
	it('describes each kind of message', () => {
		expect(messagePreview({ body: 'hi' })).toBe('hi')
		expect(messagePreview({ kind: 'sticker' })).toBe('Sent a sticker')
		expect(messagePreview({ kind: 'gif' })).toBe('Sent a GIF')
		expect(messagePreview({ kind: 'voice', voice: { duration: 12.4 } })).toBe('Sent a voice note (0:12)')
	})
})

describe('sticker labels', () => {
	it('names stickers without doubling the word', () => {
		expect(stickerLabel('popcorn')).toBe('popcorn sticker')
		expect(stickerLabel('Movie Time Sticker')).toBe('Movie Time Sticker')
		expect(stickerLabel('cat stickers')).toBe('cat stickers')
		expect(stickerLabel('  ')).toBe('Sticker')
	})
})
