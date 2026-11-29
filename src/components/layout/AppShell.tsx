import { useEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigation } from 'react-router'
import { applyTheme } from '@/lib/theme'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { Sidebar } from './Sidebar'
import { TopNavbar } from './TopNavbar'
import { RouteLoading } from '@/components/shared/RouteFeedback'
import { PersistenceNotice } from '@/components/shared/PersistenceNotice'
import { WorkspaceOnboarding } from '@/features/onboarding/WorkspaceOnboarding'

export function AppShell() {
  const { pathname } = useLocation()
  const navigation = useNavigation()
  const main = useRef<HTMLElement>(null)
  const theme = useTaskFlowStore((state) => state.data.settings.theme)
  const onboardingComplete = useTaskFlowStore((state) => state.data.settings.onboardingComplete)

  useEffect(() => { applyTheme(theme) }, [theme])
  useEffect(() => {
    if (onboardingComplete) main.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, onboardingComplete])

  if (!onboardingComplete) return <main id="main-content" ref={main} tabIndex={-1} className="min-h-svh px-4 py-10 outline-none sm:px-6"><div className="mx-auto max-w-xl"><PersistenceNotice /></div><WorkspaceOnboarding /></main>

  return (
    <div className="flex min-h-svh">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Sidebar />
      <div className="min-w-0 flex-1">
        <TopNavbar />
        {navigation.state !== 'idle' && <RouteLoading />}
        <main aria-busy={navigation.state !== 'idle'} id="main-content" ref={main} tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 outline-none sm:px-6 sm:py-9 lg:px-8">
          <PersistenceNotice />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
