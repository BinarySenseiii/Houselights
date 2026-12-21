import { MantineProvider } from '@mantine/core'
import React, { ReactNode } from 'react'
import { Toaster } from 'react-hot-toast'
import customColors, { tokens } from './Colors'
import overRideFonts, { display, text } from './Fonts'

type ThemeProviderProps = {
	children: ReactNode
}

const MantineThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
	return (
		<MantineProvider
			theme={{
				colorScheme: 'dark',
				black: tokens.page,
				white: tokens.text,
				components: {
					Text: {
						defaultProps: () => ({
							size: 'md',
							color: tokens.text,
						}),
					},
					Button: {
						styles: { root: { fontWeight: 600 } },
					},
					Tooltip: {
						defaultProps: { withArrow: true, openDelay: 250 },
					},
				},
				colors: {
					...customColors,
				},
				primaryColor: 'brand',
				primaryShade: 5,
				defaultRadius: 'sm',
				focusRingStyles: {
					styles: () => ({ outline: `2px solid ${tokens.amber}`, outlineOffset: 2 }),
				},
				globalStyles: () => ({
					':root': {
						'--rr-page': tokens.page,
						'--rr-surface': tokens.surface,
						'--rr-raised': tokens.raised,
						'--rr-line': tokens.line,
						'--rr-text': tokens.text,
						'--rr-muted': tokens.muted,
						'--rr-red': tokens.red,
						'--rr-amber': tokens.amber,
						// One data hue for single-series charts; red and amber stay reserved for actions and ratings.
						'--rr-chart': '#5B9BD5',
					},
					body: { backgroundColor: tokens.page, color: tokens.text },
				}),
				...overRideFonts,
			}}
			withGlobalStyles
			withNormalizeCSS
		>
			<Toaster
				position="bottom-center"
				toastOptions={{
					style: { background: tokens.raised, color: tokens.text, border: `1px solid ${tokens.line}` },
				}}
			/>
			<div className={`${display.variable} ${text.variable}`}>{children}</div>
		</MantineProvider>
	)
}
export default MantineThemeProvider
