import type { Workspace } from '@/types/models'
import { selectActivities, selectDashboard, selectProjects, selectAllProjectStats, selectTasks, selectUpcomingTasks } from '@/store/selectors'
import { priorityLabels, statusLabels, taskPriorities, taskStatuses } from '@/lib/taskDisplay'
import { localDate } from '@/lib/dates'

export interface DistributionItem { key: string; name: string; value: number; percentage: number; color: string }

export function selectDashboardContent(data: Workspace, today = localDate()) {
  const tasks = selectTasks(data)
  const projectStats = selectAllProjectStats(data)
  const distribution = (items: { key: string; name: string; value: number; color: string }[]): DistributionItem[] => items.map((item) => ({ ...item, percentage: tasks.length ? Math.round(item.value / tasks.length * 100) : 0 }))
  return {
    stats: selectDashboard(data, today),
    statusDistribution: distribution(taskStatuses.map((status) => ({ key: status, name: statusLabels[status], value: tasks.filter((task) => task.status === status).length, color: `var(--chart-${status})` }))),
    priorityDistribution: distribution(taskPriorities.map((priority) => ({ key: priority, name: priorityLabels[priority], value: tasks.filter((task) => task.priority === priority).length, color: `var(--chart-${priority})` }))),
    projects: selectProjects(data).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)).slice(0, 4).map((project) => ({ project, stats: projectStats[project.id] })),
    deadlines: selectUpcomingTasks(data, today).slice(0, 5),
    recentActivity: selectActivities(data, { limit: 6 }),
  }
}
