import { describe, expect, it } from 'vitest'
import { checkVideoUrl, expectedPosition, formatClock, hashUrl, needsSeek, parseYouTubeId } from './playback'

describe('playback sync', () => {
	it('advances while playing and holds while paused', () => {
		expect(expectedPosition({ playing: true, position: 100, updatedAt: 1_000 }, 6_000)).toBe(105)
		expect(expectedPosition({ playing: false, position: 100, updatedAt: 1_000 }, 60_000)).toBe(100)
		expect(expectedPosition({ playing: true, position: 0, updatedAt: 5_000 }, 1_000)).toBe(0)
	})
	it('only corrects drift beyond the limit', () => {
		expect(needsSeek(100, 101)).toBe(false)
		expect(needsSeek(100, 102)).toBe(true)
	})
	it('formats clock times', () => {
		expect(formatClock(65)).toBe('1:05')
		expect(formatClock(3725)).toBe('1:02:05')
	})
})

describe('sources', () => {
	it('reads YouTube ids from links', () => {
		expect(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe('dQw4w9WgXcQ')
		expect(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ?si=x')).toBe('dQw4w9WgXcQ')
		expect(parseYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
		expect(parseYouTubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
		expect(parseYouTubeId('https://vimeo.com/123')).toBeNull()
		expect(parseYouTubeId('not a link')).toBeNull()
	})
	it('accepts direct video files, including Cloudinary links', () => {
		const cloudinary = checkVideoUrl(
			'https://res.cloudinary.com/demo/video/upload/v1700000000/samples/my-holiday_film.mp4',
		)
		expect(cloudinary).toEqual({
			ok: true,
			url: 'https://res.cloudinary.com/demo/video/upload/v1700000000/samples/my-holiday_film.mp4',
			title: 'My holiday film',
		})
		expect(checkVideoUrl(' https://cdn.example.com/clip.webm ').ok).toBe(true)
		// No extension: allowed, the preview decides.
		expect(checkVideoUrl('https://res.cloudinary.com/demo/video/upload/f_auto/sample').ok).toBe(true)
	})
	it('turns Dropbox share links into file links', () => {
		const r = checkVideoUrl('https://www.dropbox.com/s/abc/film.mp4?dl=0')
		expect(r.ok && r.url).toBe('https://www.dropbox.com/s/abc/film.mp4?raw=1')
	})
	it('explains what it refuses', () => {
		const error = (u: string) => {
			const r = checkVideoUrl(u)
			return r.ok ? null : r.error
		}
		expect(error('')).toMatch(/Paste/)
		expect(error('not a link')).toMatch(/web address/)
		expect(error('http://cdn.example.com/a.mp4')).toMatch(/https/)
		expect(error('https://youtu.be/dQw4w9WgXcQ')).toMatch(/YouTube tab/)
		expect(error('https://cdn.example.com/live.m3u8')).toMatch(/HLS/)
		expect(error('https://cdn.example.com/film.mkv')).toMatch(/\.mkv/)
		expect(error('https://example.com/watch.html')).toMatch(/isn’t a video file/)
		expect(error('https://vimeo.com/123')).toMatch(/page/)
	})
	it('hashes addresses into short stable ids', () => {
		expect(hashUrl('https://a.com/x.mp4')).toBe(hashUrl('https://a.com/x.mp4'))
		expect(hashUrl('https://a.com/x.mp4')).not.toBe(hashUrl('https://a.com/y.mp4'))
		expect(hashUrl('https://a.com/x.mp4')).toMatch(/^[a-z0-9]{1,16}$/)
	})
})
