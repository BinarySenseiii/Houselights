'use client'

import { MoonStar, SunMedium } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** Lights down (dark) or lights up (light). Both icons render; CSS shows the right one, so there's no flash. */
export function ThemeToggle({ className }: { className?: string }) {
	const { resolvedTheme, setTheme } = useTheme()
	const next = resolvedTheme === 'dark' ? 'light' : 'dark'
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className={className}
					onClick={() => setTheme(next)}
					aria-label="Switch between light and dark"
				>
					<SunMedium className="hidden dark:block" />
					<MoonStar className="block dark:hidden" />
				</Button>
			</TooltipTrigger>
			<TooltipContent>{resolvedTheme === 'dark' ? 'Lights up' : 'Lights down'}</TooltipContent>
		</Tooltip>
	)
}
