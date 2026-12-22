export interface NavLink {
	href: string
	label: string
	private?: boolean
}

export const NAV_LINKS: NavLink[] = [
	{ href: '/nights', label: 'Movie nights', private: true },
	{ href: '/discover', label: 'Discover' },
]

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
