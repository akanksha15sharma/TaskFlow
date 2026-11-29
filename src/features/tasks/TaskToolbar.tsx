import { useSearchParams } from 'react-router'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { Button } from '@/components/ui/button'
import { readTaskFilters, resolveTaskView, taskFilterKeys } from './taskFilters'
import { StatusPriorityFilters, TaskSortSelect } from './TaskFilterControls'

export function TaskToolbar() {
  const users = useTaskFlowStore((state) => state.data.users)
  const [params, setParams] = useSearchParams()
  const filters = readTaskFilters(params, users)
  const defaultView = useTaskFlowStore((state) => state.data.settings.defaultTaskView)
  const board = resolveTaskView(params, defaultView) === 'board'
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) value ? next.set(key, value) : next.delete(key)
    setParams(next, { replace: 'q' in values })
  }
  return <div className="mb-5 space-y-4 rounded-xl border bg-card p-4">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1"><label htmlFor="task-search" className="field-label">Search tasks</label><input id="task-search" type="search" className="field-input" value={filters.query} placeholder="Search by task title" onChange={(e) => update({ q: e.target.value })} /></div>
      <div role="group" aria-label="Task view" className="flex gap-2"><Button aria-pressed={!board} onClick={() => update({ view: 'list' })}>List</Button><Button aria-pressed={board} onClick={() => update({ view: 'board' })}>Board</Button></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatusPriorityFilters filters={filters} onUpdate={update} />
      <div><label htmlFor="task-assignee-filter" className="field-label">Assignee</label><select id="task-assignee-filter" className="field-input" value={filters.assigneeId === null ? 'unassigned' : filters.assigneeId ?? ''} onChange={(e) => update({ assignee: e.target.value })}><option value="">All assignees</option><option value="unassigned">Unassigned</option>{Object.values(users).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
      <TaskSortSelect filters={filters} onUpdate={update} />
    </div>
    {taskFilterKeys.some((key) => params.has(key)) && <Button onClick={() => { const next = new URLSearchParams(params); taskFilterKeys.forEach((key) => next.delete(key)); setParams(next) }}>Clear filters</Button>}
  </div>
}
