'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { useState, type ReactNode } from 'react'
import { PageTransitionProvider } from '@/components/layout/page-transition'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/features/auth/auth-provider'

/** Everything every page needs: theme, data cache, the signed-in user, page transitions and toasts. */
export function AppProviders({ children }: { children: ReactNode }) {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 } },
			}),
	)
	return (
		<ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
			<QueryClientProvider client={queryClient}>
				<AuthProvider>
					<TooltipProvider delayDuration={300}>
						<PageTransitionProvider>{children}</PageTransitionProvider>
						<Toaster position="bottom-center" richColors closeButton />
					</TooltipProvider>
				</AuthProvider>
			</QueryClientProvider>
		</ThemeProvider>
	)
}
