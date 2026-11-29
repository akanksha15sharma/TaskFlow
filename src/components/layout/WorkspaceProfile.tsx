import { Link } from 'react-router'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import type { Color } from '@/types/models'
import { buttonStyles } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

const avatarColors: Record<Color, string> = {
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
}

export function WorkspaceProfile({ onNavigate }: { onNavigate?: () => void }) {
  const workspaceName = useTaskFlowStore((state) => state.data.settings.workspaceName)
  const user = useTaskFlowStore((state) => state.data.users[state.data.settings.currentUserId])

  return (
    <section aria-label="Workspace profile" className="mt-auto border-t pt-5">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold', avatarColors[user.avatarColor])}>{user.initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={user.name}>{user.name}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground" title={workspaceName}>{workspaceName}</p>
        </div>
        <Link to="/settings" onClick={onNavigate} aria-label="Open workspace settings" title="Open workspace settings" className={buttonStyles({ className: 'shrink-0' })}>
          <Icon name="settings" />
        </Link>
      </div>
    </section>
  )
}
