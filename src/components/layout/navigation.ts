import type { IconName } from '@/components/ui/icon'

export const navigationItems: { to: string; label: string; icon: IconName }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/projects', label: 'Projects', icon: 'projects' },
  { to: '/my-tasks', label: 'My Tasks', icon: 'tasks' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]
