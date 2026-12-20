import { Container } from '@/components/ui'
import { Anchor, Stack, Text } from '@mantine/core'
import React from 'react'
import Logo from '../Logo'
import { useFooterStyles } from './Footer.styled'

const Footer: React.FC = () => {
	const { classes } = useFooterStyles()
	return (
		<footer className={classes.root}>
			<Container>
				<Stack justify="center" align="center" spacing={6}>
					<Logo />
					<Text fz="xs" color="dimmed" ta="center" maw={560}>
						Movie data and images from{' '}
						<Anchor href="https://www.themoviedb.org" target="_blank" rel="noreferrer" fz="xs">
							TMDB
						</Anchor>
						. This product uses the TMDB API but is not endorsed or certified by TMDB.
					</Text>
					<Text fz="xs" color="dimmed">
						&copy; {new Date().getFullYear()} ReelRiot
					</Text>
				</Stack>
			</Container>
		</footer>
	)
}
export default Footer
