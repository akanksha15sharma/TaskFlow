import type { TaskFilters } from '@/store/selectors'
import { priorityLabels, statusLabels, taskPriorities, taskStatuses } from '@/lib/taskDisplay'

type Update = (values: Record<string, string>) => void
export function StatusPriorityFilters({ filters, onUpdate, prefix = 'task' }: { filters: TaskFilters; onUpdate: Update; prefix?: string }) {
  return <>
    <div><label htmlFor={`${prefix}-status-filter`} className="field-label">Status</label><select id={`${prefix}-status-filter`} className="field-input" value={filters.status ?? ''} onChange={(e) => onUpdate({ status: e.target.value })}><option value="">All statuses</option>{taskStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></div>
    <div><label htmlFor={`${prefix}-priority-filter`} className="field-label">Priority</label><select id={`${prefix}-priority-filter`} className="field-input" value={filters.priority ?? ''} onChange={(e) => onUpdate({ priority: e.target.value })}><option value="">All priorities</option>{taskPriorities.map((priority) => <option key={priority} value={priority}>{priorityLabels[priority]}</option>)}</select></div>
  </>
}

export function TaskSortSelect({ filters, onUpdate, prefix = 'task', includePriority = false }: { filters: TaskFilters; onUpdate: Update; prefix?: string; includePriority?: boolean }) {
  return <div><label htmlFor={`${prefix}-sort`} className="field-label">Sort tasks</label><select id={`${prefix}-sort`} className="field-input" value={`${filters.sort ?? 'dueDate'}:${filters.direction ?? 'asc'}`} onChange={(e) => { const [sort, direction] = e.target.value.split(':'); onUpdate({ sort, direction }) }}>
    <option value="dueDate:asc">Due date: earliest</option><option value="dueDate:desc">Due date: latest</option><option value="createdAt:desc">Newest first</option><option value="createdAt:asc">Oldest first</option>
    {includePriority && <><option value="priority:desc">High priority first</option><option value="priority:asc">Low priority first</option></>}
  </select></div>
}
