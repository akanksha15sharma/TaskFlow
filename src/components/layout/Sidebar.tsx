import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { Link, NavLink, useLocation } from 'react-router'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'
import { navigationItems } from './navigation'

export function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link to="/dashboard" onClick={onNavigate} className="inline-flex items-center gap-3 rounded-lg font-semibold tracking-tight" aria-label="TaskFlow dashboard">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Icon name="check" /></span>
      <span className="text-lg">TaskFlow</span>
    </Link>
  )
}

export function NavigationLinks({ onNavigate, label = 'Main navigation' }: { onNavigate?: () => void; label?: string }) {
  const { pathname } = useLocation()

  return (
    <nav aria-label={label} className="space-y-1">
      {navigationItems.map((item) => {
        const taskDetail = item.to === '/projects' && pathname.startsWith('/tasks/')
        const content = <><Icon name={item.icon} />{item.label}</>
        const classes = (active: boolean) => cn('flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors', active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')
        // Task details belong to the Projects section, but /projects isn't the
        // current URL. Use a section-current Link for that case.
        if (taskDetail) {
          return <Link key={item.to} to={item.to} onClick={onNavigate} aria-current="location" className={classes(true)}>{content}</Link>
        }
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) => classes(isActive)}
          >
            {content}
          </NavLink>
        )
      })}
    </nav>
  )
}

export function Sidebar() {
  const workspaceName = useTaskFlowStore((state) => state.data.settings.workspaceName)
  return (
    <aside className="sticky top-0 hidden h-svh w-64 overflow-y-auto shrink-0 flex-col border-r bg-card px-5 py-6 lg:flex" aria-label="Workspace sidebar">
      <Brand />
      <p className="mb-3 mt-9 px-3 text-xs font-medium uppercase tracking-widest text-muted-foreground">Workspace</p>
      <NavigationLinks />
      <div className="mt-auto border-t px-3 pt-5">
        <p className="text-sm font-medium">{workspaceName}</p>
        <p className="mt-1 text-sm text-muted-foreground">Frontend demo</p>
      </div>
    </aside>
  )
}
