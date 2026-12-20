import Link from 'next/link'
import { useRouter } from 'next/router'
import React from 'react'
import { useStyles } from './Navigation.styled'

type NavLinkProps = {
	link: string
	label: string
	onClose: () => void
}

const NavLink: React.FC<NavLinkProps> = ({ link, label, onClose }) => {
	const router = useRouter()
	const { classes, cx } = useStyles()
	const active = router.pathname === link

	return (
		<Link
			href={link}
			onClick={onClose}
			className={cx(classes.link, { [classes.linkActive]: active })}
			aria-current={active ? 'page' : undefined}
		>
			{label}
		</Link>
	)
}
export default NavLink
