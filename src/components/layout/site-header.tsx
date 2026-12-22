'use client'

import { Menu } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Suspense, useState } from 'react'
import { Logo } from '@/components/brand/logo'
import { Link } from '@/components/layout/page-transition'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { UserMenu } from '@/components/layout/user-menu'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/features/auth/auth-provider'
import { cn } from '@/lib/utils'
import { NAV_LINKS, isActive } from './nav-links'

/**
 * The header on every page. It shows the app's sections when you're signed in, and sign-in links when not.
 * The shell is prerendered; which link is active streams in once the address is known.
 */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
	return (
		<Suspense fallback={<HeaderContent overlay={overlay} pathname="" />}>
			<HeaderWithPath overlay={overlay} />
		</Suspense>
	)
}

function HeaderWithPath({ overlay }: { overlay: boolean }) {
	return <HeaderContent overlay={overlay} pathname={usePathname()} />
}

function HeaderContent({ overlay, pathname }: { overlay: boolean; pathname: string }) {
	const { user, status } = useAuth()
	const [open, setOpen] = useState(false)
	const links = NAV_LINKS.filter(l => !l.private || user)

	return (
		<header
			className={cn(
				'sticky top-0 z-40 w-full border-b transition-colors',
				overlay
					? 'border-transparent bg-background/60 backdrop-blur-md'
					: 'border-border/70 bg-background/85 backdrop-blur-md',
			)}
		>
			<div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
				<Link href={user ? '/nights' : '/'} className="rounded-md" aria-label="Houselights home">
					<Logo />
				</Link>
				<nav aria-label="Main" className="hidden items-center gap-1 md:flex">
					{links.map(link => (
						<Link
							key={link.href}
							href={link.href}
							aria-current={isActive(pathname, link.href) ? 'page' : undefined}
							className={cn(
								'relative rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
								'aria-[current=page]:text-foreground aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:-bottom-[13px] aria-[current=page]:after:h-0.5 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-primary',
							)}
						>
							{link.label}
						</Link>
					))}
				</nav>
				<div className="ml-auto flex items-center gap-1.5">
					<ThemeToggle className="hidden sm:inline-flex" />
					{user ? (
						<>
							<NotificationBell />
							<UserMenu />
						</>
					) : (
						<div className={cn('hidden items-center gap-1.5 sm:flex', status === 'loading' && 'invisible')}>
							<Button variant="ghost" asChild>
								<Link href="/sign-in">Sign in</Link>
							</Button>
							<Button asChild>
								<Link href="/sign-up">Host a movie night</Link>
							</Button>
						</div>
					)}
					<Sheet open={open} onOpenChange={setOpen}>
						<SheetTrigger asChild>
							<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
								<Menu />
							</Button>
						</SheetTrigger>
						<SheetContent side="right" className="w-72">
							<SheetHeader>
								<SheetTitle className="text-left">
									<Logo />
								</SheetTitle>
							</SheetHeader>
							<nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
								{links.map(link => (
									<Link
										key={link.href}
										href={link.href}
										onClick={() => setOpen(false)}
										aria-current={isActive(pathname, link.href) ? 'page' : undefined}
										className="rounded-md px-3 py-2.5 font-display text-2xl font-bold aria-[current=page]:text-primary"
									>
										{link.label}
									</Link>
								))}
								{!user && (
									<>
										<Link
											href="/sign-in"
											onClick={() => setOpen(false)}
											className="rounded-md px-3 py-2.5 font-display text-2xl font-bold"
										>
											Sign in
										</Link>
										<Button asChild className="mt-3">
											<Link href="/sign-up" onClick={() => setOpen(false)}>
												Host a movie night
											</Link>
										</Button>
									</>
								)}
								<div className="mt-4 flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
									Theme <ThemeToggle />
								</div>
							</nav>
						</SheetContent>
					</Sheet>
				</div>
			</div>
		</header>
	)
}
