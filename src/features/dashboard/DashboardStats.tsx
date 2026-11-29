import type { selectDashboard } from '@/store/selectors'

export function DashboardStats({ stats }: { stats: ReturnType<typeof selectDashboard> }) {
  const cards = [
    { name: 'Active projects', value: stats.activeProjects, detail: 'Archived projects excluded' },
    { name: 'Open tasks', value: stats.openTasks, detail: 'To Do and In Progress' },
    { name: 'Completed tasks', value: stats.completedTasks, detail: 'Done in active projects' },
    { name: 'Overdue tasks', value: stats.overdueTasks, detail: 'Unfinished and due before today' },
  ]
  return <section aria-label="Workspace statistics" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map((card) => <div key={card.name} className="rounded-xl border bg-card p-5"><h2 className="text-sm font-medium text-muted-foreground">{card.name}</h2><p className="my-3 text-3xl font-semibold">{card.value}</p><p className="text-xs text-muted-foreground">{card.detail}</p></div>)}</section>
}
