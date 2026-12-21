const menuLinks = [
	{ link: '/', label: 'Home' },
	{ link: '/browse', label: 'Browse' },
	{ link: '/discover', label: 'Discover' },
]

/** Shown only when signed in, so nothing in the menu leads to a sign-in wall. */
export const signedInLinks = [
	{ link: '/dashboard', label: 'Dashboard' },
	{ link: '/library', label: 'Library' },
	{ link: '/collections', label: 'Collections' },
]

export default menuLinks
