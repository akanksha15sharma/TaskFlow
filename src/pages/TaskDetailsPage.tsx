import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { selectActivities, selectProjectById, selectTaskById } from '@/store/selectors'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { PlaceholderSection } from '@/components/shared/PlaceholderSection'
import { ActivityList } from '@/components/shared/ActivityList'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { TaskActions } from '@/features/tasks/TaskActions'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import { PriorityBadge, TaskDueDate, TaskStatusSelect } from '@/features/tasks/TaskPresentation'
import { useToday } from '@/hooks/useToday'

export function TaskDetailsPage() {
  const { taskId = '' } = useParams()
  const data = useTaskFlowStore((state) => state.data)
  const task = selectTaskById(data, taskId)
  return task ? <TaskWorkspace key={task.id} taskId={task.id} /> : <>
    <PageHeader title="Task not found" description="This task may have been deleted, or the address may be incorrect." />
    <PlaceholderSection title="Return to your work" description="Choose a project to find its current tasks."><Link className="text-link" to="/projects">Browse Projects</Link></PlaceholderSection>
  </>
}

function TaskWorkspace({ taskId }: { taskId: string }) {
  const data = useTaskFlowStore((state) => state.data)
  const task = selectTaskById(data, taskId)
  const navigate = useNavigate()
  const today = useToday()
  const [editing, setEditing] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  if (!task) return null
  const project = selectProjectById(data, task.projectId)
  if (!project) return null
  const projectPath = `/projects/${encodeURIComponent(project.id)}`
  const readOnly = project.archivedAt !== null
  const activities = selectActivities(data, { taskId, limit: Number.MAX_SAFE_INTEGER })
  return <>
    <PageHeader title={task.title} description={`Task in ${project.name}.`}
      breadcrumbs={<><Link className="hover:underline" to="/projects">Projects</Link><span aria-hidden="true">/</span><Link className="break-words hover:underline" to={projectPath}>{project.name}</Link><span aria-hidden="true">/</span><span className="break-words" aria-current="page">{task.title}</span></>}
      actions={!readOnly && <TaskActions task={task} readOnly={false} onEdit={() => setEditing(true)} onFeedback={setFeedback} onDeleted={() => navigate(`${projectPath}/tasks`)} />} />
    <FeedbackMessage feedback={feedback} />
    {readOnly && <section aria-label="Archived task project" className="mb-6 rounded-xl border bg-card p-4"><p className="font-medium">Archived project — read-only task</p><p className="mt-1 text-sm text-muted-foreground">Restore the project from its overview before editing or deleting this task.</p><Link className="text-link mt-3 inline-block" to={projectPath}>Open project overview</Link></section>}
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card><CardHeader><CardTitle>Description</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{task.description || 'No description yet.'}</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Task activity</CardTitle></CardHeader><CardContent><ActivityList activities={activities} users={data.users} /></CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Task information</CardTitle></CardHeader><CardContent>
        <dl className="space-y-5">
          <div><dt className="mb-2 text-sm font-medium">Status</dt><dd><TaskStatusSelect task={task} readOnly={readOnly} onFeedback={setFeedback} /></dd></div>
          <div><dt className="mb-2 text-sm font-medium">Priority</dt><dd><PriorityBadge priority={task.priority} /></dd></div>
          <div><dt className="mb-2 text-sm font-medium">Assignee</dt><dd className="break-words text-sm">{task.assigneeId ? data.users[task.assigneeId].name : 'Unassigned'}</dd></div>
          <div><dt className="mb-2 text-sm font-medium">Due date</dt><dd><TaskDueDate task={task} today={today} /></dd></div>
          <div><dt className="mb-2 text-sm font-medium">Project</dt><dd><Link className="text-link break-words" to={projectPath}>{project.name}</Link></dd></div>
        </dl>
        <Link className="text-link mt-6 inline-block" to={`${projectPath}/tasks`}>Open project tasks</Link>
      </CardContent></Card>
    </div>
    {editing && !readOnly && <TaskFormDialog project={project} task={task} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setFeedback({ message: 'Task changes applied.' }) }} />}
  </>
}
