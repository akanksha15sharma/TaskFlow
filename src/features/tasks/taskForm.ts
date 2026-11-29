import type { Task, TaskPriority, TaskStatus, User } from '@/types/models'
import type { TaskFlowState } from '@/store/createTaskFlowStore'
import { isCalendarDate } from '@/lib/dates'
import { taskPriorities, taskStatuses } from '@/lib/taskDisplay'
import { byId } from '@/lib/validation'

export interface TaskDraft {
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assigneeId: string
  dueDate: string
}
export type TaskFieldErrors = Partial<Record<keyof TaskDraft, string>>
export function taskDraft(task?: Task, status: TaskStatus = 'todo', currentUserId = ''): TaskDraft {
  return { title: task?.title ?? '', description: task?.description ?? '', status: task?.status ?? status, priority: task?.priority ?? 'medium', assigneeId: task ? task.assigneeId ?? '' : currentUserId, dueDate: task?.dueDate ?? '' }
}
export function validateTaskDraft(draft: TaskDraft, users: Record<string, User>): TaskFieldErrors {
  const errors: TaskFieldErrors = {}
  if (!draft.title.trim()) errors.title = 'Enter a task title.'
  else if (draft.title.trim().length > 120) errors.title = 'Use 120 characters or fewer.'
  if (draft.description.trim().length > 2000) errors.description = 'Use 2,000 characters or fewer.'
  if (!taskStatuses.includes(draft.status)) errors.status = 'Choose a valid status.'
  if (!taskPriorities.includes(draft.priority)) errors.priority = 'Choose a valid priority.'
  if (draft.assigneeId && !byId(users, draft.assigneeId)) errors.assigneeId = 'Choose an existing profile or Unassigned.'
  if (draft.dueDate && !isCalendarDate(draft.dueDate)) errors.dueDate = 'Choose a valid due date.'
  return errors
}

type Submission = { ok: true; id: string } | { ok: false; errors: TaskFieldErrors; message?: string }
export function submitTaskDraft(actions: Pick<TaskFlowState, 'data' | 'createTask' | 'updateTask'>, draft: TaskDraft, projectId: string, taskId?: string): Submission {
  const errors = validateTaskDraft(draft, actions.data.users)
  if (Object.keys(errors).length) return { ok: false, errors }
  const input = { title: draft.title.trim(), description: draft.description.trim(), status: draft.status, priority: draft.priority, assigneeId: draft.assigneeId || null, dueDate: draft.dueDate || null }
  if (taskId !== undefined) {
    if (byId(actions.data.tasks, taskId)?.projectId !== projectId) return { ok: false, errors: {}, message: 'Task not found in this project.' }
    const result = actions.updateTask(taskId, input)
    return result.ok ? { ok: true, id: taskId } : { ok: false, errors: {}, message: result.error }
  }
  const result = actions.createTask({ ...input, projectId })
  return result.ok ? { ok: true, id: result.value } : { ok: false, errors: {}, message: result.error }
}
