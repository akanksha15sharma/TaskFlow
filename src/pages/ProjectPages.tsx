import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { isOverdue, selectActivities, selectProjectById, selectProjectStats, selectTasks } from '@/store/selectors'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { PlaceholderSection } from '@/components/shared/PlaceholderSection'
import { ActivityList } from '@/components/shared/ActivityList'
import { ProjectActions } from '@/features/projects/ProjectActions'
import { ProjectFormDialog } from '@/features/projects/ProjectFormDialog'
import { ProjectProgress } from '@/features/projects/ProjectProgress'
import { formatProjectDate } from '@/features/projects/projectForm'
import { useToday } from '@/hooks/useToday'
import { addDays } from '@/lib/dates'
import { cn } from '@/lib/utils'

export function ProjectLayout() {
  const { projectId = '' } = useParams()
  const data = useTaskFlowStore((state) => state.data)
  const project = selectProjectById(data, projectId)
  // Reset page-local forms/feedback when moving between project IDs.
  return project ? <ProjectWorkspace key={project.id} projectId={project.id} /> : <>
    <PageHeader title="Project not found" description="This project may have been deleted, or the address may be incorrect." />
    <PlaceholderSection title="Return to your projects" description="Choose an existing project or create a new one."><Link className="text-link" to="/projects">Browse Projects</Link></PlaceholderSection>
  </>
}

function ProjectWorkspace({ projectId }: { projectId: string }) {
  const data = useTaskFlowStore((state) => state.data)
  const project = selectProjectById(data, projectId)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  if (!project) return null
  const base = `/projects/${encodeURIComponent(project.id)}`

  return (
    <>
      <PageHeader title={project.name} description={project.description || 'No description yet.'}
        breadcrumbs={<><Link className="hover:underline" to="/projects">Projects</Link><span aria-hidden="true">/</span><span className="break-words" aria-current="page">{project.name}</span></>}
        actions={<>{!project.archivedAt && <Button onClick={() => setEditing(true)}>Edit project</Button>}<ProjectActions project={project} onFeedback={setFeedback} onDeleted={() => navigate(project.archivedAt ? '/projects?status=archived' : '/projects')} /></>} />
      <FeedbackMessage feedback={feedback} />
      {project.archivedAt && <section aria-label="Archived project" className="mb-6 rounded-xl border bg-card p-4"><p className="font-medium">Archived project</p><p className="mt-1 text-sm text-muted-foreground">This project is read-only. Use More → Restore to resume editing.</p></section>}
      <nav aria-label="Project navigation" className="mb-6 flex gap-2 border-b pb-3">
        {[{ to: base, label: 'Overview', end: true }, { to: `${base}/tasks`, label: 'Tasks', end: false }].map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => cn('rounded-lg px-4 py-2 text-sm font-medium', isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted')}>{tab.label}</NavLink>
        ))}
      </nav>
      <Outlet />
      {editing && <ProjectFormDialog project={project} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setFeedback({ message: 'Project changes applied.' }) }} />}
    </>
  )
}

export function ProjectOverviewPage() {
  const { projectId = '' } = useParams()
  const data = useTaskFlowStore((state) => state.data)
  const project = selectProjectById(data, projectId)
  const today = useToday()
  if (!project) return null
  const stats = selectProjectStats(data, projectId)
  const tasks = selectTasks(data, { projectId, projects: 'all' })
  const overdue = tasks.filter((task) => isOverdue(task, today)).length
  const upcoming = tasks.filter((task) => task.status !== 'done' && task.dueDate !== null && task.dueDate >= today && task.dueDate <= addDays(today, 7)).slice(0, 5)
  const activities = selectActivities(data, { projectId, limit: 6 })

  return (
    <div className="space-y-6">
      <Card><CardHeader><CardTitle>Project overview</CardTitle></CardHeader><CardContent>
        <ProjectProgress stats={stats} name={project.name} />
        <dl className="my-6 grid grid-cols-2 gap-4 sm:grid-cols-4">{[['To Do', stats.todo], ['In Progress', stats.in_progress], ['Done', stats.done], ['Overdue', overdue]].map(([label, count]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-semibold">{count}</dd></div>)}</dl>
        <p className="text-sm text-muted-foreground">{project.targetDate ? `Target date: ${formatProjectDate(project.targetDate)}` : 'No target date'}</p>
      </CardContent></Card>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader><CardTitle>Upcoming project tasks</CardTitle></CardHeader><CardContent>
          <p className="mb-4 text-sm text-muted-foreground">Unfinished tasks due today or in the next seven days.</p>
          {upcoming.length ? <ul className="divide-y">{upcoming.map((task) => <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><Link className="text-link min-w-0 break-words" to={`/tasks/${encodeURIComponent(task.id)}`}>{task.title}</Link><div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">{task.dueDate === today ? 'Today' : formatProjectDate(task.dueDate)}</span><span className="rounded-md border px-2 py-1 text-xs">{task.status === 'todo' ? 'To Do' : 'In Progress'}</span></div></li>)}</ul> : <p className="py-3 text-sm text-muted-foreground">{stats.total ? 'No upcoming deadlines.' : 'No tasks yet.'}</p>}
          <Link className="text-link mt-4 inline-block" to={`/projects/${encodeURIComponent(project.id)}/tasks`}>View tasks</Link>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Project activity</CardTitle></CardHeader><CardContent>
          <ActivityList activities={activities} users={data.users} />
        </CardContent></Card>
      </div>
    </div>
  )
}
