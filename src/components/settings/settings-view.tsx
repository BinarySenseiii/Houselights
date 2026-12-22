import { type ReactNode } from 'react'
import { AccountSettings } from '@/components/settings/account-settings'
import { AlertSettings } from '@/components/settings/alert-settings'
import { AppearanceSettings } from '@/components/settings/appearance-settings'
import { NightUpdateSettings } from '@/components/settings/night-update-settings'
import { ProfileSettings } from '@/components/settings/profile-settings'
import { Separator } from '@/components/ui/separator'

function Section({
	id,
	title,
	description,
	children,
}: {
	id: string
	title: string
	description: string
	children: ReactNode
}) {
	return (
		<section aria-labelledby={id} className="grid gap-6 py-10 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-12">
			<div>
				<h2 id={id} className="text-3xl">
					{title}
				</h2>
				<p className="mt-1 text-sm text-muted-foreground">{description}</p>
			</div>
			<div className="max-w-xl">{children}</div>
		</section>
	)
}

export function SettingsView() {
	return (
		<div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
			<h1 className="text-5xl sm:text-6xl">Settings</h1>
			<Section id="profile" title="Profile" description="What people see in your movie nights.">
				<ProfileSettings />
			</Section>
			<Separator />
			<Section id="notifications" title="Notifications" description="How Houselights lets you know something happened.">
				<div className="space-y-6">
					<NightUpdateSettings />
					<AlertSettings />
				</div>
			</Section>
			<Separator />
			<Section id="appearance" title="Appearance" description="Light or dark, on this device.">
				<AppearanceSettings />
			</Section>
			<Separator />
			<Section id="account" title="Account" description="Signing in and out.">
				<AccountSettings />
			</Section>
		</div>
	)
}
