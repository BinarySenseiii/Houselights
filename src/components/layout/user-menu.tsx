'use client'

import { LogOut, MoonStar, Settings, SunMedium } from 'lucide-react'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { Link, usePageTransition } from '@/components/layout/page-transition'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UserAvatar } from '@/components/user/user-avatar'
import { useAuth } from '@/features/auth/auth-provider'

export function UserMenu() {
	const { user, profile, signOut } = useAuth()
	const { resolvedTheme, setTheme } = useTheme()
	const { navigate } = usePageTransition()
	if (!user) return null
	const name = profile?.displayName || user.displayName || 'You'
	return (
		<DropdownMenu>
			<DropdownMenuTrigger className="rounded-full focus-visible:outline-2" aria-label="Account menu">
				<UserAvatar name={name} photo={profile?.photoURL || user.photoURL} />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-60">
				<DropdownMenuLabel className="font-normal">
					<p className="truncate font-semibold">{name}</p>
					<p className="truncate text-xs text-muted-foreground">
						{profile?.username ? `@${profile.username}` : user.email}
					</p>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem asChild>
					<Link href="/settings">
						<Settings /> Settings
					</Link>
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
					{resolvedTheme === 'dark' ? <SunMedium /> : <MoonStar />}
					{resolvedTheme === 'dark' ? 'Lights up (light theme)' : 'Lights down (dark theme)'}
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					onSelect={async () => {
						await signOut()
						toast.success('Signed out. See you at the next one.')
						navigate('/')
					}}
				>
					<LogOut /> Sign out
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
