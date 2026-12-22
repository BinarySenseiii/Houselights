import { type ReactNode } from 'react'
import { AuthGate } from '@/components/auth/auth-gate'
import { VerifyEmailBanner } from '@/components/auth/verify-email-banner'
import { SiteHeader } from '@/components/layout/site-header'
import { AlertsProvider } from '@/features/alerts/alerts-provider'

/** Pages that need an account: movie nights, the screening room and settings. */
export default function AppLayout({ children }: { children: ReactNode }) {
	return (
		<>
			<SiteHeader />
			<VerifyEmailBanner />
			<main id="main" className="min-h-[calc(100dvh-4rem)]">
				<AuthGate>
					<AlertsProvider>{children}</AlertsProvider>
				</AuthGate>
			</main>
		</>
	)
}
