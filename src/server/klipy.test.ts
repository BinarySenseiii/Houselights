import { describe, expect, it } from 'vitest'
import { customerId, toResult } from './klipy'

const file = (name: string, w = 498, h = 280) => ({
	url: `https://static.klipy.com/ii/abc/14/af/${name}`,
	width: w,
	height: h,
})

const gifItem = {
	id: 8041071659142944,
	slug: 'hello-hi-662',
	title: 'Hello',
	file: {
		hd: { gif: file('hd.gif'), webp: file('hd.webp'), jpg: file('hd.jpg'), mp4: file('hd.mp4') },
		md: {
			gif: file('md.gif', 320, 180),
			webp: file('md.webp', 320, 180),
			jpg: file('md.jpg', 320, 180),
			mp4: file('md.mp4', 320, 180),
		},
		sm: {
			gif: file('sm.gif', 200, 112),
			webp: file('sm.webp', 200, 112),
			jpg: file('sm.jpg', 200, 112),
			mp4: file('sm.mp4', 200, 112),
		},
	},
}

describe('KLIPY results', () => {
	it('keeps the sizes the chat uses', () => {
		expect(toResult(gifItem, 'gifs')).toEqual({
			id: 'hello-hi-662',
			title: 'Hello',
			width: 320,
			height: 180,
			preview: 'https://static.klipy.com/ii/abc/14/af/sm.webp',
			webp: 'https://static.klipy.com/ii/abc/14/af/md.webp',
			mp4: 'https://static.klipy.com/ii/abc/14/af/md.mp4',
			still: 'https://static.klipy.com/ii/abc/14/af/md.jpg',
		})
	})

	it('leaves out the MP4 for stickers', () => {
		expect(toResult(gifItem, 'stickers')?.mp4).toBe('')
	})

	it('drops ads, items without media and media from other hosts', () => {
		expect(toResult({ ...gifItem, type: 'ad' }, 'gifs')).toBeNull()
		expect(toResult({ slug: 'x' }, 'gifs')).toBeNull()
		const elsewhere = {
			slug: 'x',
			file: { md: { webp: { url: 'https://evil.example/a.webp', width: 10, height: 10 } } },
		}
		expect(toResult(elsewhere, 'stickers')).toBeNull()
	})

	it('needs an MP4 for a GIF', () => {
		const noMp4 = { slug: 'x', file: { md: { webp: file('a.webp'), jpg: file('a.jpg') } } }
		expect(toResult(noMp4, 'gifs')).toBeNull()
		expect(toResult(noMp4, 'stickers')).not.toBeNull()
	})

	it('sends KLIPY an anonymous, stable customer id', () => {
		expect(customerId('abc')).toBe(customerId('abc'))
		expect(customerId('abc')).not.toContain('abc')
		expect(customerId('abc')).toHaveLength(32)
	})
})
