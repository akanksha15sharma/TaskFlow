import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTaskFlowApi, useTaskFlowStore } from '@/store/useTaskFlowStore'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { TaskList } from '@/features/tasks/TaskViews'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import { useToday } from '@/hooks/useToday'
import { selectProjectById, selectTaskById } from '@/store/selectors'
import { MyTasksToolbar } from '@/features/my-tasks/MyTasksToolbar'
import { clearMyTaskFilters, readMyTaskFilters, selectMyTaskContent } from '@/features/my-tasks/myTaskFilters'

export function MyTasksPage() {
  const currentUserId = useTaskFlowStore((state) => state.data.settings.currentUserId)
  return <MyTaskWorkspace key={currentUserId} />
}

function MyTaskWorkspace() {
  const data = useTaskFlowStore((state) => state.data)
  const store = useTaskFlowApi()
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const content = selectMyTaskContent(data, readMyTaskFilters(params, data), today)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const editing = editingId ? selectTaskById(data, editingId) : undefined
  const project = editing ? selectProjectById(data, editing.projectId) : undefined
  const eligible = !!editing && editing.assigneeId === data.settings.currentUserId && project?.archivedAt === null

  useEffect(() => {
    if (editingId && !eligible) {
      setEditingId(null)
      setFeedback({ message: 'The task is no longer in your active assignments. Your list has been refreshed.' })
    }
  }, [editingId, eligible])

  return <>
    <PageHeader title="My Tasks" description={`Tasks assigned to ${content.user.name} across active projects. Completed tasks remain visible unless filtered out.`} actions={<Link className="text-link" to="/projects">Browse Projects</Link>} />
    <FeedbackMessage feedback={feedback} />
    {savedId && selectTaskById(data, savedId) && <Link className="text-link mb-5 inline-block" to={`/tasks/${encodeURIComponent(savedId)}`}>View saved task</Link>}
    <MyTasksToolbar />
    <p role="status" className="mb-4 text-sm text-muted-foreground">Showing {content.tasks.length} of {content.total} assigned tasks · {content.overdue} overdue in your active assignments</p>
    {content.tasks.length ? <TaskList label="My task list" tasks={content.tasks} users={data.users} projects={data.projects} readOnly={false} today={today} onEdit={(task) => setEditingId(task.id)} onFeedback={setFeedback} />
      : <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">{content.total ? 'No matching tasks' : 'No assigned tasks'}</h2><p className="mt-2 text-sm text-muted-foreground">{content.total ? 'Change or clear your filters to see more of your assignments.' : 'Assign tasks to yourself in an active project to see them here.'}</p><div className="mt-4 flex flex-wrap gap-3">{content.total > 0 && <Button onClick={() => setParams(clearMyTaskFilters(params))}>Clear filters</Button>}<Link className="text-link" to="/projects">Browse projects</Link></div></section>}
    {editing && project && eligible && <TaskFormDialog key={editing.id} project={project} task={editing} onClose={() => setEditingId(null)} onSaved={(id) => {
      setEditingId(null); setSavedId(id)
      const latest = store.getState().data
      const task = selectTaskById(latest, id)
      setFeedback({ message: task?.assigneeId === latest.settings.currentUserId ? 'Task changes applied. Filters may hide it from this view.' : 'Task updated. It is no longer assigned to you.' })
    }} />}
  </>
}
