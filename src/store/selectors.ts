import type { Task, TaskPriority, TaskStatus, Workspace } from '@/types/models'
import { addDays, localDate } from '@/lib/dates'
import { byId } from '@/lib/validation'

export interface TaskFilters {
  projectId?: string
  status?: TaskStatus
  priority?: TaskPriority
  assigneeId?: string | null
  query?: string
  projects?: 'active' | 'archived' | 'all'
  sort?: 'dueDate' | 'createdAt' | 'priority'
  direction?: 'asc' | 'desc'
}

export const selectCurrentUser = (data: Workspace) => data.users[data.settings.currentUserId]
export const selectProjectById = (data: Workspace, id: string) => byId(data.projects, id)
export const selectTaskById = (data: Workspace, id: string) => byId(data.tasks, id)

export function selectProjects(data: Workspace, archived = false, query = '') {
  const search = query.trim().toLowerCase()
  return Object.values(data.projects).filter((p) => (p.archivedAt !== null) === archived && p.name.toLowerCase().includes(search)).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
}

export function selectTasks(data: Workspace, filters: TaskFilters = {}): Task[] {
  const search = filters.query?.trim().toLowerCase() ?? ''
  const scope = filters.projects ?? 'active'
  const result = Object.values(data.tasks).filter((task) => {
    const project = byId(data.projects, task.projectId)
    if (!project || (scope === 'active' && project.archivedAt !== null) || (scope === 'archived' && project.archivedAt === null)) return false
    return (filters.projectId === undefined || task.projectId === filters.projectId)
      && (filters.status === undefined || task.status === filters.status)
      && (filters.priority === undefined || task.priority === filters.priority)
      && (filters.assigneeId === undefined || task.assigneeId === filters.assigneeId)
      && task.title.toLowerCase().includes(search)
  })
  const direction = filters.direction === 'desc' ? -1 : 1
  return result.sort((a, b) => {
    if (filters.sort === 'createdAt') return direction * a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
    if (filters.sort === 'priority') {
      const rank = { low: 0, medium: 1, high: 2 }
      const difference = direction * (rank[a.priority] - rank[b.priority])
      if (difference) return difference
    }
    if (a.dueDate === null && b.dueDate !== null) return 1
    if (b.dueDate === null && a.dueDate !== null) return -1
    const dateDirection = filters.sort === 'priority' ? 1 : direction
    return dateDirection * (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  })
}

export const isOverdue = (task: Task, today = localDate()) => task.status !== 'done' && task.dueDate !== null && task.dueDate < today
export const selectMyTasks = (data: Workspace, filters: Omit<TaskFilters, 'assigneeId' | 'projects'> = {}) => selectTasks(data, { ...filters, assigneeId: data.settings.currentUserId, projects: 'active' })
export const selectOverdueTasks = (data: Workspace, today = localDate()) => selectTasks(data).filter((task) => isOverdue(task, today))

export function selectUpcomingTasks(data: Workspace, today = localDate(), days = 7) {
  const end = addDays(today, days)
  return selectTasks(data).filter((task) => task.status !== 'done' && task.dueDate !== null && task.dueDate >= today && task.dueDate <= end)
}

export interface ProjectStats { total: number; todo: number; in_progress: number; done: number; progress: number }
const emptyProjectStats = (): ProjectStats => ({ total: 0, todo: 0, in_progress: 0, done: 0, progress: 0 })

export function selectAllProjectStats(data: Workspace): Record<string, ProjectStats> {
  const stats = Object.fromEntries(Object.keys(data.projects).map((id) => [id, emptyProjectStats()]))
  for (const task of Object.values(data.tasks)) {
    const project = byId(stats, task.projectId)
    if (project) { project.total++; project[task.status]++ }
  }
  for (const project of Object.values(stats)) project.progress = project.total ? Math.round(project.done / project.total * 100) : 0
  return stats
}

export function selectProjectStats(data: Workspace, projectId: string): ProjectStats {
  const stats = emptyProjectStats()
  if (!byId(data.projects, projectId)) return stats
  for (const task of Object.values(data.tasks)) {
    if (task.projectId === projectId) { stats.total++; stats[task.status]++ }
  }
  stats.progress = stats.total ? Math.round(stats.done / stats.total * 100) : 0
  return stats
}

export function selectDashboard(data: Workspace, today = localDate()) {
  const tasks = selectTasks(data)
  const completed = tasks.filter((task) => task.status === 'done').length
  return { activeProjects: selectProjects(data).length, totalTasks: tasks.length, openTasks: tasks.length - completed, completedTasks: completed, overdueTasks: tasks.filter((task) => isOverdue(task, today)).length }
}

export function selectActivities(data: Workspace, options: { projectId?: string; taskId?: string; limit?: number } = {}) {
  return Object.values(data.activities)
    .filter((item) => (options.projectId === undefined || item.projectId === options.projectId) && (options.taskId === undefined || item.taskId === options.taskId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, options.limit ?? 10))
}
