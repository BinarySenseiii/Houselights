import type { Metadata } from 'next'
import { SettingsView } from '@/components/settings/settings-view'

// Signed-in pages render once Firebase Auth has resolved in the browser (see AuthGate), so there is no
// server-rendered UI to validate for instant navigation.
export const instant = false

export const metadata: Metadata = { title: 'Settings', robots: { index: false } }

export default function SettingsPage() {
	return <SettingsView />
}
