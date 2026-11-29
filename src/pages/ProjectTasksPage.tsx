import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import type { Task, TaskStatus } from '@/types/models'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { selectProjectById, selectProjectStats, selectTasks } from '@/store/selectors'
import { Button } from '@/components/ui/button'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { useToday } from '@/hooks/useToday'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import { TaskToolbar } from '@/features/tasks/TaskToolbar'
import { TaskList } from '@/features/tasks/TaskViews'
import { TaskBoard } from '@/features/tasks/KanbanBoard'
import { readTaskFilters, resolveTaskView, taskFilterKeys } from '@/features/tasks/taskFilters'

type Editor = { task: Task } | { status: TaskStatus }
export function ProjectTasksPage() {
  const { projectId = '' } = useParams()
  return <ProjectTaskWorkspace key={projectId} projectId={projectId} />
}

function ProjectTaskWorkspace({ projectId }: { projectId: string }) {
  const data = useTaskFlowStore((state) => state.data)
  const project = selectProjectById(data, projectId)
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const [editor, setEditor] = useState<Editor | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const defaultView = useTaskFlowStore((state) => state.data.settings.defaultTaskView)
  if (!project) return null
  const tasks = selectTasks(data, { ...readTaskFilters(params, data.users), projectId, projects: 'all' })
  const total = selectProjectStats(data, projectId).total
  const readOnly = project.archivedAt !== null
  const board = resolveTaskView(params, defaultView) === 'board'
  const viewProps = { tasks, users: data.users, readOnly, today, onEdit: (task: Task) => setEditor({ task }), onFeedback: setFeedback }

  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Project tasks</h2>{!readOnly && <Button variant="primary" onClick={() => setEditor({ status: 'todo' })}>New task</Button>}</div>
    <FeedbackMessage feedback={feedback} />
    {lastSaved && data.tasks[lastSaved] && <Link className="text-link mb-5 inline-block" to={`/tasks/${encodeURIComponent(lastSaved)}`}>View saved task</Link>}
    <TaskToolbar />
    <p role="status" className="mb-4 text-sm text-muted-foreground">Showing {tasks.length} of {total} project tasks</p>
    {!tasks.length && <div className="mb-5 rounded-xl border bg-card p-5"><h3 className="font-semibold">{total ? 'No matching tasks' : 'No tasks yet'}</h3><p className="mt-2 text-sm text-muted-foreground">{total ? 'Change or clear your filters to see more tasks.' : readOnly ? 'Restore this project before adding work.' : 'Create your first task to start tracking progress.'}</p>
      {total > 0 && <Button className="mt-4" onClick={() => { const next = new URLSearchParams(params); taskFilterKeys.forEach((key) => next.delete(key)); setParams(next) }}>Clear filters</Button>}
    </div>}
    {board ? <TaskBoard {...viewProps} projectId={projectId} onCreate={(status) => setEditor({ status })} /> : <TaskList {...viewProps} />}
    {editor && !readOnly && <TaskFormDialog key={'task' in editor ? editor.task.id : `new-${editor.status}`} project={project} task={'task' in editor ? editor.task : undefined} initialStatus={'status' in editor ? editor.status : undefined} onClose={() => setEditor(null)} onSaved={(id) => {
      const creating = 'status' in editor
      setEditor(null); setLastSaved(id)
      setFeedback({ message: creating ? 'Task created. Filters may hide it from the current view.' : 'Task changes applied.' })
    }} />}
  </>
}
