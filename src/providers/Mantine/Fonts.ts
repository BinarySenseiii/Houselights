import { MantineThemeOverride } from '@mantine/core'
import { Big_Shoulders_Display, Instrument_Sans } from 'next/font/google'

// Display: a condensed marquee face for titles and headings.
export const display = Big_Shoulders_Display({
	subsets: ['latin'],
	weight: ['600', '700', '800'],
	variable: '--font-display',
})

// Text: a quiet, legible sans for everything else.
export const text = Instrument_Sans({
	subsets: ['latin'],
	weight: ['400', '500', '600', '700'],
	variable: '--font-text',
})

const overRideFonts: MantineThemeOverride = {
	fontFamily: text.style.fontFamily,
	headings: {
		fontFamily: display.style.fontFamily,
		fontWeight: 800,
		sizes: {
			h1: { fontSize: '3rem', lineHeight: 1 },
			h2: { fontSize: '2.25rem', lineHeight: 1.05 },
			h3: { fontSize: '1.75rem', lineHeight: 1.1 },
			h4: { fontSize: '1.375rem', lineHeight: 1.15 },
			h5: { fontSize: '1.125rem', lineHeight: 1.2 },
			h6: { fontSize: '1rem', lineHeight: 1.2 },
		},
	},
}

export default overRideFonts
