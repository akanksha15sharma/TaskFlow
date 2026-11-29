import { useSearchParams } from 'react-router'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { selectProjects } from '@/store/selectors'
import { Button } from '@/components/ui/button'
import { StatusPriorityFilters, TaskSortSelect } from '@/features/tasks/TaskFilterControls'
import { clearMyTaskFilters, myTaskFilterKeys, readMyTaskFilters } from './myTaskFilters'

export function MyTasksToolbar() {
  const data = useTaskFlowStore((state) => state.data)
  const [params, setParams] = useSearchParams()
  const filters = readMyTaskFilters(params, data)
  const projects = selectProjects(data)
  const unavailable = filters.projectId && !projects.some((project) => project.id === filters.projectId)
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) value ? next.set(key, value) : next.delete(key)
    setParams(next, { replace: 'q' in values })
  }
  return <section aria-label="My task filters" className="mb-5 space-y-4 rounded-xl border bg-card p-4">
    <div><label htmlFor="my-task-search" className="field-label">Search my tasks</label><input id="my-task-search" className="field-input" type="search" placeholder="Search by task title" value={filters.query ?? ''} onChange={(e) => update({ q: e.target.value })} /></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <div><label htmlFor="my-task-project" className="field-label">Project</label><select id="my-task-project" className="field-input" value={filters.projectId ?? ''} onChange={(e) => update({ project: e.target.value })}><option value="">All active projects</option>{unavailable && <option value={filters.projectId} disabled>Unavailable project</option>}{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div>
      <StatusPriorityFilters filters={filters} onUpdate={update} prefix="my-task" />
      <div><label htmlFor="my-task-deadline" className="field-label">Deadline</label><select id="my-task-deadline" className="field-input" value={filters.deadline} onChange={(e) => update({ deadline: e.target.value === 'all' ? '' : e.target.value })}><option value="all">All deadlines</option><option value="overdue">Overdue</option><option value="today">Due today</option><option value="next7days">Next 7 days</option></select></div>
      <TaskSortSelect filters={filters} onUpdate={update} prefix="my-task" includePriority />
    </div>
    {myTaskFilterKeys.some((key) => params.has(key)) && <Button onClick={() => setParams(clearMyTaskFilters(params))}>Clear filters</Button>}
  </section>
}
