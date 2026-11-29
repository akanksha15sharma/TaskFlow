import { Link } from 'react-router'
import type { Project } from '@/types/models'
import type { selectProjectStats } from '@/store/selectors'
import { Card } from '@/components/ui/card'
import { Icon } from '@/components/ui/icon'
import type { Feedback } from '@/components/shared/FeedbackMessage'
import { ProjectActions } from './ProjectActions'
import { ProjectProgress } from './ProjectProgress'
import { formatProjectDate } from './projectForm'

const palette: Record<Project['color'], string> = {
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
}

export function ProjectCard({ project, stats, onEdit, onFeedback }: { project: Project; stats: ReturnType<typeof selectProjectStats>; onEdit: () => void; onFeedback: (feedback: Feedback) => void }) {
  return (
    <Card className="flex min-w-0 flex-col p-5">
      <div className="mb-4 flex items-center justify-between gap-3"><span className={`grid size-10 place-items-center rounded-xl ${palette[project.color]}`}><Icon name="projects" /></span>{project.archivedAt && <span className="rounded-md border px-2 py-1 text-xs">Archived</span>}</div>
      <h2 className="break-words text-lg font-semibold">{project.name}</h2>
      <p className="mb-6 mt-2 line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">{project.description || 'No description yet.'}</p>
      <div className="mt-auto"><ProjectProgress stats={stats} name={project.name} /><p className="mt-4 text-sm text-muted-foreground">{project.targetDate ? `Target: ${formatProjectDate(project.targetDate)}` : 'No target date'}</p></div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4"><Link to={`/projects/${encodeURIComponent(project.id)}`} aria-label={`Open ${project.name}`} className="text-link">Open project</Link><ProjectActions project={project} onEdit={onEdit} onFeedback={onFeedback} /></div>
    </Card>
  )
}
