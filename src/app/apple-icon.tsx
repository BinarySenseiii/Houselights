import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** The home-screen icon: the bulb mark on velvet, without rounded corners (iOS adds its own). */
export default function AppleIcon() {
	return new ImageResponse(
		<div
			style={{
				width: '100%',
				height: '100%',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				background: '#1d1016',
			}}
		>
			<svg width="132" height="132" viewBox="0 0 64 64">
				<path
					d="M32 10c-10.4 0-17.6 7.6-17.6 17.3 0 6.2 3.3 10.7 6.9 14 2.1 1.9 2.9 4 2.9 6.2h15.6c0-2.2 1-4.5 3.1-6.4 3.6-3.3 6.7-7.8 6.7-13.8C49.6 17.6 42.2 10 32 10Z"
					fill="none"
					stroke="#ea2a31"
					strokeWidth="4.2"
					strokeLinejoin="round"
				/>
				<path d="M25.8 54.6h12.4" stroke="#f2b544" strokeWidth="4.2" strokeLinecap="round" />
				<path d="M26 26.6c2.3-4.1 5.2-5.7 9-5" stroke="#f2b544" strokeWidth="3.4" strokeLinecap="round" />
			</svg>
		</div>,
		size,
	)
}
