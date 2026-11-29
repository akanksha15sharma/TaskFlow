import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { selectProjects } from '@/store/selectors'
import { Button, buttonStyles } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { ProjectFormDialog } from '@/features/projects/ProjectFormDialog'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import type { Project } from '@/types/models'

export function ProjectPickerDialog({ projects, onClose, onChoose }: { projects: Project[]; onClose: () => void; onChoose: (projectId: string) => void }) {
  const active = projects.filter((project) => project.archivedAt === null)
  const [selectedId, setSelectedId] = useState(active[0]?.id ?? '')
  const selected = active.find((project) => project.id === selectedId)
  return <ModalDialog title="Choose a project" description="Select an active project for your new task." onClose={onClose}>
    <div className="mt-5"><label htmlFor="quick-task-project" className="field-label">Project</label><select autoFocus id="quick-task-project" className="field-input" value={selected?.id ?? ''} onChange={(e) => setSelectedId(e.target.value)}><option value="">Choose a project</option>{active.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div>
    {!active.length && <p className="mt-3 text-sm text-muted-foreground">Create or restore a project before adding a task.</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!selected} onClick={() => { if (selected) onChoose(selected.id) }}>Continue</Button></div>
  </ModalDialog>
}

type Editor = { kind: 'project' } | { kind: 'pick' } | { kind: 'task'; projectId: string }
const quickActionClass = 'h-11 whitespace-nowrap'
export function DashboardQuickActions() {
  const data = useTaskFlowStore((state) => state.data)
  const active = selectProjects(data)
  const [editor, setEditor] = useState<Editor | null>(null)
  const navigate = useNavigate()
  const taskProject = editor?.kind === 'task' ? active.find((p) => p.id === editor.projectId) : undefined
  return <>
    <div role="group" aria-label="Quick actions" className="flex flex-wrap items-center gap-2">
      <Button className={quickActionClass} variant="primary" onClick={() => setEditor({ kind: 'project' })}>New project</Button>
      <Button className={quickActionClass} disabled={!active.length} onClick={() => setEditor({ kind: 'pick' })}>New task</Button>
      <Link className={buttonStyles({ className: quickActionClass })} to="/projects"><Icon name="projects" className="shrink-0" />Browse projects</Link>
      {!active.length && <p className="w-full max-w-xs text-xs text-muted-foreground">Create or restore a project to add tasks.</p>}
    </div>
    {editor?.kind === 'project' && <ProjectFormDialog onClose={() => setEditor(null)} onSaved={(id) => { setEditor(null); navigate(`/projects/${encodeURIComponent(id)}`) }} />}
    {(editor?.kind === 'pick' || (editor?.kind === 'task' && !taskProject)) && <ProjectPickerDialog projects={active} onClose={() => setEditor(null)} onChoose={(projectId) => setEditor({ kind: 'task', projectId })} />}
    {editor?.kind === 'task' && taskProject && <TaskFormDialog key={taskProject.id} project={taskProject} onClose={() => setEditor(null)} onSaved={(id) => { setEditor(null); navigate(`/tasks/${encodeURIComponent(id)}`) }} />}
  </>
}
