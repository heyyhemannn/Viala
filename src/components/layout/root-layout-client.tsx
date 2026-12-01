'use client'

import { usePathname } from 'next/navigation'
import { AuthGuard } from '@/components/auth/auth-guard'
import AppProviders from '@/components/providers/app-providers'

const STANDALONE_PAGES = [
  '/',
  '/login',
  '/features',
  '/impact',
  '/how-it-works',
  '/comparison',
  '/pricing',
  '/about',
  '/careers',
  '/outcomes',
  '/get-started',
]

const ROUTE_GROUPS_WITH_LAYOUT = [
  '/billing',
  '/enhanced-alerts',
  '/patient-notifications',
  '/system-validation',
]

interface RootLayoutClientProps {
  children: React.ReactNode
}

/**
 * Package 1E: Removed transitive import of unmounted AppLayout/Sidebar/Header
 * so production routes cannot pull mock operational components or src/lib/db.ts.
 */
export function RootLayoutClient({ children }: RootLayoutClientProps) {
  const pathname = usePathname()
  const isStandalonePage =
    STANDALONE_PAGES.includes(pathname) ||
    pathname.startsWith('/blog') ||
    pathname.startsWith('/documentation') ||
    pathname.startsWith('/security') ||
    pathname.startsWith('/privacy-policy') ||
    pathname.startsWith('/terms-of-service') ||
    pathname.startsWith('/cookie-policy') ||
    pathname.startsWith('/test')
  const hasOwnLayout = ROUTE_GROUPS_WITH_LAYOUT.some((route) =>
    pathname.startsWith(route)
  )

  return (
    <AppProviders>
      {isStandalonePage || hasOwnLayout ? (
        <>{children}</>
      ) : (
        <AuthGuard>{children}</AuthGuard>
      )}
    </AppProviders>
  )
}
