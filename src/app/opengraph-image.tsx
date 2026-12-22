import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

export const alt = 'Houselights: plan movie nights with friends and watch together'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const display = readFile(join(process.cwd(), 'src/assets/og/big-shoulders-display-latin-800-normal.woff'))
const text = readFile(join(process.cwd(), 'src/assets/og/instrument-sans-latin-500-normal.woff'))

const BULBS = Array.from({ length: 23 }, (_, i) => i)

/** The share card: a marquee row of bulbs, the tagline with its red marker loop, and the wordmark. */
export default async function Image() {
	return new ImageResponse(
		<div
			style={{
				width: '100%',
				height: '100%',
				display: 'flex',
				flexDirection: 'column',
				background: '#120d10',
				color: '#f5eee8',
				padding: '56px 72px',
				position: 'relative',
			}}
		>
			<div style={{ display: 'flex', gap: 30, position: 'absolute', top: 28, left: 72 }}>
				{BULBS.map(i => (
					<div
						key={i}
						style={{
							width: 14,
							height: 14,
							borderRadius: 14,
							background: i % 3 === 0 ? '#3a2a24' : '#f2b544',
							boxShadow: i % 3 === 0 ? 'none' : '0 0 18px #f2b544',
						}}
					/>
				))}
			</div>
			<div
				style={{
					display: 'flex',
					flexDirection: 'column',
					marginTop: 70,
					fontFamily: 'Display',
					fontSize: 168,
					lineHeight: 0.86,
					letterSpacing: -2,
				}}
			>
				<div style={{ display: 'flex' }}>Lights down.</div>
				<div style={{ display: 'flex', alignItems: 'center' }}>
					Friends
					<div style={{ display: 'flex', position: 'relative', marginLeft: 36, padding: '0 14px' }}>
						in.
						<svg width="290" height="220" viewBox="0 0 250 190" style={{ position: 'absolute', left: -52, top: -34 }}>
							<path
								d="M40 100c-8-50 60-86 128-78 62 8 82 60 52 104-30 44-130 56-176 16C20 122 34 70 90 50"
								fill="none"
								stroke="#ea2a31"
								strokeWidth="9"
								strokeLinecap="round"
							/>
						</svg>
					</div>
				</div>
			</div>
			<div
				style={{
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'flex-end',
					marginTop: 'auto',
					fontFamily: 'Text',
				}}
			>
				<div style={{ display: 'flex', fontSize: 30, color: '#cbbdb5', maxWidth: 640 }}>
					Plan the night, vote on the film, and watch together in sync.
				</div>
				<div style={{ display: 'flex', fontFamily: 'Display', fontSize: 64, letterSpacing: -1 }}>
					house<span style={{ color: '#ea2a31' }}>lights</span>
				</div>
			</div>
		</div>,
		{
			...size,
			fonts: [
				{ name: 'Display', data: await display, style: 'normal', weight: 800 },
				{ name: 'Text', data: await text, style: 'normal', weight: 500 },
			],
		},
	)
}
