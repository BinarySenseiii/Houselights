import { Logo } from '@/components/brand/logo'
import { Link } from '@/components/layout/page-transition'

/** Footer with the attribution TMDB's terms require. */
export function SiteFooter() {
	return (
		<footer className="border-t">
			<div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto] lg:px-8">
				<div className="max-w-md space-y-3">
					<Logo />
					<p className="text-sm text-muted-foreground">
						Movie nights with friends, wherever everyone is. Lights down, friends in.
					</p>
					<p className="text-xs text-muted-foreground">
						Film data and images from{' '}
						<a
							href="https://www.themoviedb.org"
							target="_blank"
							rel="noopener noreferrer"
							className="underline underline-offset-2 hover:text-foreground"
						>
							TMDB
						</a>
						. This product uses the TMDB API but is not endorsed or certified by TMDB.
					</p>
				</div>
				<nav aria-label="Footer" className="flex gap-8 text-sm">
					<ul className="space-y-2">
						<li>
							<Link href="/discover" className="text-muted-foreground hover:text-foreground">
								Discover films
							</Link>
						</li>
						<li>
							<Link href="/nights" className="text-muted-foreground hover:text-foreground">
								Your movie nights
							</Link>
						</li>
					</ul>
					<ul className="space-y-2">
						<li>
							<Link href="/sign-in" className="text-muted-foreground hover:text-foreground">
								Sign in
							</Link>
						</li>
						<li>
							<Link href="/sign-up" className="text-muted-foreground hover:text-foreground">
								Create an account
							</Link>
						</li>
					</ul>
				</nav>
			</div>
		</footer>
	)
}
