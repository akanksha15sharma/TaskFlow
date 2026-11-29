import type { Task } from '@/types/models'
import { priorityLabels, statusLabels, taskStatuses } from '@/lib/taskDisplay'
import { isOverdue } from '@/store/selectors'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { formatCalendarDate } from '@/lib/dates'
import type { Feedback } from '@/components/shared/FeedbackMessage'

export function PriorityBadge({ priority }: { priority: Task['priority'] }) {
  const colors = { low: 'bg-muted text-muted-foreground', medium: 'bg-secondary text-secondary-foreground', high: 'bg-destructive/10 text-destructive' }
  return <span className={`inline-block rounded-md px-2 py-1 text-sm ${colors[priority]}`}>{priorityLabels[priority]}</span>
}

export function TaskDueDate({ task, today }: { task: Task; today: string }) {
  return <span className={isOverdue(task, today) ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>{task.dueDate === null ? 'No due date' : task.dueDate === today ? 'Today' : formatCalendarDate(task.dueDate)}{isOverdue(task, today) && ' · Overdue'}</span>
}

export function TaskStatusSelect({ task, readOnly, onFeedback }: { task: Task; readOnly: boolean; onFeedback: (feedback: Feedback) => void }) {
  const store = useTaskFlowApi()
  if (readOnly) return <span className="text-sm">{statusLabels[task.status]}</span>
  return <select className="field-input text-sm" aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => {
    const status = taskStatuses.find((value) => value === event.target.value)
    if (!status || status === task.status) return
    const result = store.getState().changeTaskStatus(task.id, status)
    onFeedback(result.ok ? { message: `Task status changed to ${statusLabels[status]}.` } : { message: result.error, error: true })
  }}>{taskStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select>
}
