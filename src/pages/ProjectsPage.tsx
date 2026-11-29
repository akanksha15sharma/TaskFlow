import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { Project } from '@/types/models'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { selectProjects, selectAllProjectStats } from '@/store/selectors'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { PlaceholderSection } from '@/components/shared/PlaceholderSection'
import { ProjectCard } from '@/features/projects/ProjectCard'
import { ProjectFormDialog } from '@/features/projects/ProjectFormDialog'

export function ProjectsPage() {
  const data = useTaskFlowStore((state) => state.data)
  const stats = useMemo(() => selectAllProjectStats(data), [data])
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<Project | 'new' | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const query = params.get('q') ?? ''
  const hasSearch = !!query.trim()
  const hasProjects = Object.keys(data.projects).length > 0
  const archived = params.get('status') === 'archived'
  const projects = selectProjects(data, archived, query)
  const totalInView = selectProjects(data, archived).length

  function filter(key: 'q' | 'status', value: string) {
    const next = new URLSearchParams(params)
    if (value && !(key === 'status' && value === 'active')) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q' })
    setFeedback(null)
  }

  return (
    <>
      <PageHeader title="Projects" description="Organize your work and see how every project is progressing." actions={<Button variant="primary" onClick={() => setEditing('new')}>New project</Button>} />
      <FeedbackMessage feedback={feedback} />
      <div className="mb-6 flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1"><label htmlFor="project-search" className="field-label">Search projects</label><input id="project-search" type="search" className="field-input" placeholder="Search by project name" value={query} onChange={(event) => filter('q', event.target.value)} /></div>
        <div className="sm:w-44"><label htmlFor="project-status" className="field-label">Show projects</label><select id="project-status" className="field-input" value={archived ? 'archived' : 'active'} onChange={(event) => filter('status', event.target.value)}><option value="active">Active</option><option value="archived">Archived</option></select></div>
        {query && <Button onClick={() => filter('q', '')}>Clear search</Button>}
      </div>
      <p role="status" className="mb-4 text-sm text-muted-foreground">{projects.length} {archived ? 'archived' : 'active'} {projects.length === 1 ? 'project' : 'projects'}{hasSearch ? ' match your search' : ''}</p>
      {projects.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{projects.map((project) => <ProjectCard key={project.id} project={project} stats={stats[project.id]} onEdit={() => setEditing(project)} onFeedback={setFeedback} />)}</div>
        : <PlaceholderSection title={hasSearch ? 'No matching projects' : archived ? 'No archived projects' : 'No active projects'} description={hasSearch ? 'Try another project name or clear your search.' : archived ? 'Archived projects will appear here. Restore them whenever you are ready to resume.' : hasProjects ? 'Create a project or restore an archived project to resume work.' : 'Create your first project to start organizing your work.'}>
          {hasSearch ? <Button onClick={() => filter('q', '')}>Clear search</Button> : !archived && <Button variant="primary" onClick={() => setEditing('new')}>{hasProjects ? 'New project' : 'Create your first project'}</Button>}
          {!hasSearch && !archived && hasProjects && <Button onClick={() => filter('status', 'archived')}>View archived projects</Button>}
          {!totalInView && archived && <Button onClick={() => filter('status', 'active')}>View active projects</Button>}
        </PlaceholderSection>}
      {editing && <ProjectFormDialog key={editing === 'new' ? 'new' : editing.id} project={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={(id) => {
        const creating = editing === 'new'
        setEditing(null)
        if (creating) navigate(`/projects/${encodeURIComponent(id)}`)
        else setFeedback({ message: 'Project changes applied.' })
      }} />}
    </>
  )
}
