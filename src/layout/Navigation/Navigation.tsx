import { Box, Burger, Group, Header, Paper, Transition } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import React from 'react'
import { HEADER_HEIGHT, useStyles } from './Navigation.styled'

import { Container } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import menuLinks, { signedInLinks } from '@/mock/menu-lnks'
import { useRouter } from 'next/router'
import Logo from '../Logo'
import NavLink from './NavLink'
import NotificationBell from './NotificationBell'
import UserMenu from './UserMenu'

const Navigation: React.FC = () => {
	const [opened, { toggle, close }] = useDisclosure(false)
	const { pathname } = useRouter()
	const { user } = useAuth()
	const { classes } = useStyles()

	const links = user ? [...menuLinks, ...signedInLinks] : menuLinks
	const items = links.map(link => <NavLink key={link.label} onClose={close} {...link} />)

	return (
		<div className="relative">
			<Header
				height={HEADER_HEIGHT}
				mb={120}
				className={`${classes.root} ${pathname === '/movie/[slug]' ? 'static' : 'fixed'}`}
			>
				<Container>
					<Box className={classes.header}>
						<Logo />

						<Group spacing={28} className={classes.links} noWrap>
							<nav aria-label="Main" className="flex items-center gap-6">
								{items}
							</nav>
							<Group spacing={10} noWrap>
								<NotificationBell />
								<UserMenu />
							</Group>
						</Group>
						<Box className={classes.burger}>
							<Group spacing={6} noWrap>
								<NotificationBell />
								<Burger opened={opened} onClick={toggle} size="sm" aria-label={opened ? 'Close menu' : 'Open menu'} />
							</Group>
						</Box>
					</Box>
				</Container>
			</Header>
			<Transition transition="pop" mounted={opened}>
				{styles => (
					<Paper className={classes.dropdown} style={styles} component="nav" aria-label="Main">
						{items}
						<Box px={16} py="sm">
							<UserMenu fullWidth />
						</Box>
					</Paper>
				)}
			</Transition>
		</div>
	)
}
export default Navigation
