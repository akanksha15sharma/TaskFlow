import { useEffect, useRef, useState } from 'react'
import type { Project } from '@/types/models'
import { useTaskFlowApi, useTaskFlowStore } from '@/store/useTaskFlowStore'
import { selectProjectStats } from '@/store/selectors'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/ModalDialog'
import type { Feedback } from '@/components/shared/FeedbackMessage'

export function ProjectDeleteDialog({ project, total, error, onClose, onConfirm }: { project: Project; total: number; error: string; onClose: () => void; onConfirm: () => void }) {
  return <ModalDialog title={`Delete ${project.name}?`} description={`This permanently removes the project, its ${total} ${total === 1 ? 'task' : 'tasks'}, and all of its activity from this workspace. This cannot be undone.`} onClose={onClose}>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-2"><Button autoFocus onClick={onClose}>Cancel</Button><Button variant="danger" onClick={onConfirm}>Delete project</Button></div>
  </ModalDialog>
}

export function ProjectActions({ project, onEdit, onFeedback, onDeleted }: { project: Project; onEdit?: () => void; onFeedback: (feedback: Feedback) => void; onDeleted?: () => void }) {
  const store = useTaskFlowApi()
  const data = useTaskFlowStore((state) => state.data)
  const [confirming, setConfirming] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [error, setError] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)
  const total = confirming ? selectProjectStats(data, project.id).total : 0

  useEffect(() => {
    if (!menuOpen) return
    const outside = (event: PointerEvent) => {
      if (menu.current && event.target instanceof Node && !menu.current.contains(event.target)) menu.current.open = false
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) { menu.current.open = false; menu.current.querySelector('summary')?.focus() }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [menuOpen])

  const closeMenu = () => {
    if (menu.current) { menu.current.open = false; menu.current.querySelector('summary')?.focus() }
  }
  function archiveOrRestore() {
    closeMenu()
    const result = project.archivedAt ? store.getState().restoreProject(project.id) : store.getState().archiveProject(project.id)
    onFeedback(result.ok ? { message: project.archivedAt ? 'Project restored.' : 'Project archived. Find it in the Archived view.' } : { message: result.error, error: true })
  }

  function remove() {
    const result = store.getState().deleteProject(project.id)
    if (!result.ok) { setError(result.error); return }
    setConfirming(false)
    onFeedback({ message: 'Project deleted.' })
    onDeleted?.()
  }

  return (
    <>
      <details ref={menu} onToggle={(event) => setMenuOpen(event.currentTarget.open)} className="relative">
        <summary aria-label={`Actions for ${project.name}`} className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-accent">More <span aria-hidden="true">⌄</span></summary>
        <div className="absolute right-0 z-30 mt-2 grid w-44 gap-1 rounded-xl border bg-popover p-2 shadow-lg">
          {!project.archivedAt && onEdit && <Button onClick={() => { closeMenu(); onEdit() }}>Edit</Button>}
          <Button onClick={archiveOrRestore}>{project.archivedAt ? 'Restore' : 'Archive'}</Button>
          <Button onClick={() => { closeMenu(); setError(''); setConfirming(true) }}>Delete</Button>
        </div>
      </details>
      {confirming && <ProjectDeleteDialog project={project} total={total} error={error} onClose={() => setConfirming(false)} onConfirm={remove} />}
    </>
  )
}
