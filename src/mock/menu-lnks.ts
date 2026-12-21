const menuLinks = [
	{ link: '/', label: 'Home' },
	{ link: '/browse', label: 'Browse' },
	{ link: '/discover', label: 'Discover' },
	{ link: '/community', label: 'Community' },
]

/** Shown only when signed in, so nothing in the menu leads to a sign-in wall. Collections and Stats live in the account menu. */
export const signedInLinks = [
	{ link: '/dashboard', label: 'Dashboard' },
	{ link: '/feed', label: 'Feed' },
	{ link: '/library', label: 'Library' },
]

export default menuLinks
