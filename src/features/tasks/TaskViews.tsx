import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Project, Task, User } from '@/types/models'
import type { Feedback } from '@/components/shared/FeedbackMessage'
import { TaskActions } from './TaskActions'
import { PriorityBadge, TaskDueDate, TaskStatusSelect } from './TaskPresentation'

export interface ViewProps {
  tasks: Task[]
  users: Record<string, User>
  projects?: Record<string, Project>
  readOnly: boolean
  today: string
  onEdit: (task: Task) => void
  onFeedback: (feedback: Feedback) => void
}

export function TaskCard({ task, users, projects, readOnly, today, onEdit, onFeedback, row = false, dragHandle }: Omit<ViewProps, 'tasks'> & { task: Task; row?: boolean; dragHandle?: ReactNode }) {
  const label = row ? 'mb-1 block text-xs text-muted-foreground 2xl:sr-only' : 'mb-1 block text-xs text-muted-foreground'
  return <article className={row ? 'grid grid-cols-2 items-start gap-4 rounded-xl border bg-card p-4 2xl:grid-cols-[minmax(0,2fr)_minmax(8rem,1fr)_5rem_minmax(0,1fr)_minmax(0,1fr)_auto]' : 'space-y-4 rounded-xl border bg-card p-4'}>
    <div className={row ? 'col-span-2 min-w-0 2xl:col-span-1' : 'flex min-w-0 items-start justify-between gap-2'}><Link className="text-link break-words" to={`/tasks/${encodeURIComponent(task.id)}`}>{task.title}</Link>{dragHandle}</div>
    <div className="min-w-0"><span className={label}>Status</span><TaskStatusSelect task={task} readOnly={readOnly} onFeedback={onFeedback} /></div>
    <div><span className={label}>Priority</span><PriorityBadge priority={task.priority} /></div>
    <div className="min-w-0 break-words"><span className={label}>{projects ? 'Project' : 'Assignee'}</span>{projects?.[task.projectId] ? <Link className="text-link break-words" to={`/projects/${encodeURIComponent(task.projectId)}`}>{projects[task.projectId].name}</Link> : <span className="text-sm">{task.assigneeId ? users[task.assigneeId].name : 'Unassigned'}</span>}</div>
    <div><span className={label}>Due date</span><TaskDueDate task={task} today={today} /></div>
    <div className={row ? 'col-span-2 2xl:col-span-1' : ''}><TaskActions task={task} readOnly={readOnly} onEdit={() => onEdit(task)} onFeedback={onFeedback} /></div>
  </article>
}

export function TaskList({ label = 'Project task list', ...props }: ViewProps & { label?: string }) {
  return <ul aria-label={label} className="space-y-3">{props.tasks.map((task) => <li key={task.id}><TaskCard {...props} task={task} row /></li>)}</ul>
}
