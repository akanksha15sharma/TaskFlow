import type { Workspace } from '@/types/models'
import type { TaskFilters } from '@/store/selectors'
import { isOverdue, selectCurrentUser, selectMyTasks } from '@/store/selectors'
import { readTaskFilters } from '@/features/tasks/taskFilters'
import { addDays, localDate } from '@/lib/dates'

export const deadlineFilters = ['all', 'overdue', 'today', 'next7days'] as const
export type DeadlineFilter = typeof deadlineFilters[number]
export interface MyTaskFilters extends Pick<TaskFilters, 'projectId' | 'status' | 'priority' | 'query' | 'sort' | 'direction'> { deadline: DeadlineFilter }
export const myTaskFilterKeys = ['q', 'project', 'status', 'priority', 'deadline', 'sort', 'direction']

export function readMyTaskFilters(params: URLSearchParams, data: Workspace): MyTaskFilters {
  const common = readTaskFilters(params, data.users)
  return {
    query: common.query,
    projectId: params.get('project') || undefined,
    status: common.status,
    priority: common.priority,
    sort: params.get('sort') === 'priority' ? 'priority' : common.sort,
    direction: common.direction,
    deadline: deadlineFilters.find((value) => value === params.get('deadline')) ?? 'all',
  }
}

export function clearMyTaskFilters(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params)
  myTaskFilterKeys.forEach((key) => next.delete(key))
  return next
}

export function selectMyTaskContent(data: Workspace, filters: MyTaskFilters, today = localDate()) {
  const owned = selectMyTasks(data)
  const candidates = selectMyTasks(data, filters)
  const end = addDays(today, 7)
  const tasks = candidates.filter((task) => {
    if (filters.deadline === 'all') return true
    if (filters.deadline === 'overdue') return isOverdue(task, today)
    if (task.status === 'done' || task.dueDate === null) return false
    return filters.deadline === 'today' ? task.dueDate === today : task.dueDate >= today && task.dueDate <= end
  })
  return { user: selectCurrentUser(data), tasks, total: owned.length, overdue: owned.filter((task) => isOverdue(task, today)).length }
}
