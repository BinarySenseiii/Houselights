'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const subscribe = () => () => undefined

const THEMES = [
	{ value: 'light', label: 'Light', icon: Sun },
	{ value: 'dark', label: 'Dark', icon: Moon },
	{ value: 'system', label: 'Match my device', icon: Monitor },
] as const

/** Light, dark, or whatever the device uses. The screening room is always dark. */
export function AppearanceSettings() {
	const { theme, setTheme } = useTheme()
	// The theme is only known in the browser; show nothing selected until then rather than the wrong one.
	const mounted = useSyncExternalStore(
		subscribe,
		() => true,
		() => false,
	)
	return (
		<div className="space-y-3">
			<ToggleGroup
				type="single"
				variant="outline"
				value={mounted ? (theme ?? 'system') : ''}
				onValueChange={v => v && setTheme(v)}
				aria-label="Theme"
				className="flex-wrap"
			>
				{THEMES.map(({ value, label, icon: Icon }) => (
					<ToggleGroupItem key={value} value={value} className="px-3">
						<Icon /> {label}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<p className="text-sm text-muted-foreground">The screening room stays dark either way, like a cinema.</p>
		</div>
	)
}
