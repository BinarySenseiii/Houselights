import { useMantineTheme } from '@mantine/core'
import Link from 'next/link'

const Logo = () => {
	const { colors } = useMantineTheme()
	return (
		<Link href="/" className="no-underline">
			{/* The logo is on every page, header and footer, so it isn't a heading: each page has its own h1. */}
			<span
				className="rr-display block"
				style={{ fontSize: 30, fontWeight: 800, fontStyle: 'italic', lineHeight: 1.3, color: 'var(--rr-text)' }}
			>
				REEL<span style={{ color: colors['brand'][4] }}>RIOT</span>
			</span>
		</Link>
	)
}

export default Logo
