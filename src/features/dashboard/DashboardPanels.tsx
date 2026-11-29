import { Link } from 'react-router'
import type { Workspace } from '@/types/models'
import type { selectDashboardContent } from './dashboardSelectors'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { ProjectProgress } from '@/features/projects/ProjectProgress'
import { PriorityBadge, TaskDueDate } from '@/features/tasks/TaskPresentation'
import { statusLabels } from '@/lib/taskDisplay'
import { ActivityList } from '@/components/shared/ActivityList'

type Content = ReturnType<typeof selectDashboardContent>
export function DashboardProjectProgress({ projects }: { projects: Content['projects'] }) {
  return <Card><CardHeader><CardTitle>Project progress</CardTitle></CardHeader><CardContent>
    <p className="mb-5 text-sm text-muted-foreground">Your four most recently updated active projects.</p>
    {projects.length ? <ul className="space-y-6">{projects.map(({ project, stats }) => <li key={project.id}><Link className="text-link mb-3 inline-block break-words" to={`/projects/${encodeURIComponent(project.id)}`}>{project.name}</Link><ProjectProgress stats={stats} name={project.name} /></li>)}</ul> : <p className="text-sm text-muted-foreground">No active projects. Create one or restore an archived project to get started.</p>}
    <Link className="text-link mt-5 inline-block" to="/projects">View all projects</Link>
  </CardContent></Card>
}

export function DashboardDeadlines({ tasks, data, today }: { tasks: Content['deadlines']; data: Workspace; today: string }) {
  return <Card><CardHeader><CardTitle>Upcoming deadlines</CardTitle></CardHeader><CardContent>
    <p className="mb-4 text-sm text-muted-foreground">Up to five unfinished tasks due today through day seven, across active projects.</p>
    {tasks.length ? <ul className="divide-y">{tasks.map((task) => <li key={task.id} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start">
      <div className="min-w-0"><Link className="text-link break-words" to={`/tasks/${encodeURIComponent(task.id)}`}>{task.title}</Link><Link className="mt-1 block break-words rounded-sm text-sm text-muted-foreground hover:underline" to={`/projects/${encodeURIComponent(task.projectId)}`}>{data.projects[task.projectId].name}</Link></div>
      <div className="flex shrink-0 flex-wrap items-center gap-2"><TaskDueDate task={task} today={today} /><span className="rounded-md border px-2 py-1 text-xs">{statusLabels[task.status]}</span><PriorityBadge priority={task.priority} /></div>
    </li>)}</ul> : <p className="py-3 text-sm text-muted-foreground">No upcoming deadlines. Overdue, completed, and undated tasks are not included here. <Link className="text-link" to="/projects">Browse projects and tasks</Link></p>}
  </CardContent></Card>
}

export function DashboardActivity({ activities, data }: { activities: Content['recentActivity']; data: Workspace }) {
  return <Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent><p className="mb-4 text-sm text-muted-foreground">Latest workspace updates, including archived projects.</p><ActivityList activities={activities} users={data.users} projects={data.projects} tasks={data.tasks} /></CardContent></Card>
}
