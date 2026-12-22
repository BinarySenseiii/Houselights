export interface NavLink {
	href: string
	label: string
	/** Only for signed-in people. */
	private?: boolean
}

export const NAV_LINKS: NavLink[] = [
	{ href: '/nights', label: 'Movie nights', private: true },
	{ href: '/discover', label: 'Discover' },
]

/** Whether a nav link is the current section (its page or anything under it). */
export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
