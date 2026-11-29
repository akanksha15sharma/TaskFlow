import type { Task, TaskPriority, TaskStatus, User } from '@/types/models'

export const taskStatuses: TaskStatus[] = ['todo', 'in_progress', 'done']
export const taskPriorities: TaskPriority[] = ['low', 'medium', 'high']
export const statusLabels: Record<TaskStatus, string> = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' }
export const priorityLabels: Record<TaskPriority, string> = { low: 'Low', medium: 'Medium', high: 'High' }

export function describeTaskUpdate(before: Task, after: Task, users: Record<string, User>): string {
  const changes: string[] = []
  if (before.title !== after.title) changes.push('title')
  if (before.description !== after.description) changes.push('description')
  if (before.status !== after.status) changes.push(`status: ${statusLabels[after.status]}`)
  if (before.priority !== after.priority) changes.push(`priority: ${priorityLabels[after.priority]}`)
  if (before.assigneeId !== after.assigneeId) changes.push(`assignee: ${after.assigneeId === null ? 'Unassigned' : users[after.assigneeId]?.name ?? 'Unknown user'}`)
  if (before.dueDate !== after.dueDate) changes.push(`due date: ${after.dueDate ?? 'None'}`)
  return changes.length ? `Updated ${changes.join('; ')}.` : 'Updated task details.'
}
