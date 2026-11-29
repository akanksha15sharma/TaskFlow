import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { MobileNavigation } from './MobileNavigation'
import { ThemeToggle } from './ThemeToggle'

export function TopNavbar() {
  const workspaceName = useTaskFlowStore((state) => state.data.settings.workspaceName)
  return (
    <header className="sticky top-0 z-20 flex min-h-18 items-center justify-between gap-3 border-b bg-card px-4 py-3 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <MobileNavigation />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold"><span className="lg:hidden">TaskFlow</span><span className="hidden lg:inline">{workspaceName}</span></p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">A little clarity for your work.</p>
        </div>
      </div>
      <ThemeToggle />
    </header>
  )
}
