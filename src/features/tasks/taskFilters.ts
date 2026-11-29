import type { User } from '@/types/models'
import type { TaskFilters } from '@/store/selectors'
import { taskPriorities, taskStatuses } from '@/lib/taskDisplay'
import { byId } from '@/lib/validation'

export const taskFilterKeys = ['q', 'status', 'priority', 'assignee', 'sort', 'direction']
export function readTaskFilters(params: URLSearchParams, users: Record<string, User>): TaskFilters {
  const status = params.get('status')
  const priority = params.get('priority')
  const assignee = params.get('assignee')
  return {
    query: params.get('q') ?? '',
    status: taskStatuses.find((value) => value === status),
    priority: taskPriorities.find((value) => value === priority),
    assigneeId: assignee === 'unassigned' ? null : assignee && byId(users, assignee) ? assignee : undefined,
    sort: params.get('sort') === 'createdAt' ? 'createdAt' : 'dueDate',
    direction: params.get('direction') === 'desc' ? 'desc' : 'asc',
  }
}

export function resolveTaskView(params: URLSearchParams, defaultView: 'list' | 'board'): 'list' | 'board' {
  const view = params.get('view')
  return view === 'list' || view === 'board' ? view : defaultView
}
