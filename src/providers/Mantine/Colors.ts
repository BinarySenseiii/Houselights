import { MantineThemeOverride } from '@mantine/core'

/**
 * ReelRiot palette.
 * - dark: charcoal surfaces, from screen-light text (0) down to the deepest well (9).
 *   dark[7] is the page, dark[6] a surface, dark[5] a raised surface, dark[4] a hairline.
 * - brand: the house red, used for primary actions and the active state only.
 * - marquee: amber, used only for ratings.
 */
const customColors: MantineThemeOverride['colors'] = {
	dark: ['#ECEAE6', '#C8C7C3', '#A3A4AA', '#80828B', '#33363F', '#262931', '#1D1F24', '#15161A', '#101114', '#0B0C0E'],
	brand: ['#ffe2e6', '#ffb3b8', '#fc8389', '#f9525a', '#f6222d', '#dd0913', '#ad040e', '#7c0109', '#4d0003', '#200000'],
	marquee: ['#FFF7E3', '#FDEBBE', '#FADC93', '#F7CC67', '#F2B544', '#E3A12C', '#C2841E', '#9A6716', '#704A10', '#472E09'],
}

export const tokens = {
	page: '#15161A',
	surface: '#1D1F24',
	raised: '#262931',
	line: '#33363F',
	text: '#ECEAE6',
	muted: '#A3A4AA',
	red: '#dd0913',
	amber: '#F2B544',
}

export default customColors
