import type { Activity, Project, Task, User } from '@/types/models'
import { Link } from 'react-router'

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function ActivityList({ activities, users, projects, tasks }: { activities: Activity[]; users: Record<string, User>; projects?: Record<string, Project>; tasks?: Record<string, Task> }) {
  return activities.length ? <ul className="space-y-4">{activities.map((activity) => <li key={activity.id}><p className="break-words text-sm">{users[activity.actorId].name}: {activity.message}</p>
    {projects?.[activity.projectId] && <Link className="text-link mt-1 inline-block break-words" to={`/projects/${encodeURIComponent(activity.projectId)}`}>{projects[activity.projectId].name}</Link>}
    {activity.taskId && tasks?.[activity.taskId] && <Link className="text-link ml-3 mt-1 inline-block break-words" to={`/tasks/${encodeURIComponent(activity.taskId)}`}>{tasks[activity.taskId].title}</Link>}
    <time dateTime={activity.createdAt} className="mt-1 block text-xs text-muted-foreground">{dateTimeFormatter.format(new Date(activity.createdAt))}</time></li>)}</ul> : <p className="text-sm text-muted-foreground">No activity yet.</p>
}
