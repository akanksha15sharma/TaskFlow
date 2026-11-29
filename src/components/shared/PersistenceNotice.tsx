import { Button } from '@/components/ui/button'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'

export function PersistenceNotice() {
  const persistence = useTaskFlowStore((state) => state.persistence)
  const retrySave = useTaskFlowStore((state) => state.retrySave)
  const continueWithoutSaving = useTaskFlowStore((state) => state.continueWithoutSaving)
  const reloadWorkspace = useTaskFlowStore((state) => state.reloadWorkspace)
  const resetDemoData = useTaskFlowStore((state) => state.resetDemoData)
  if (persistence.status === 'saved') return null

  return (
    <section aria-label="Workspace storage" className="mb-6 rounded-xl border bg-card p-4">
      <p role="status" className="text-sm leading-relaxed">{persistence.message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {persistence.status === 'unsaved' && <Button onClick={retrySave}>Retry saving</Button>}
        {persistence.status !== 'temporary' && <Button onClick={continueWithoutSaving}>Continue without saving</Button>}
        <Button onClick={() => {
          if (window.confirm('Reload the saved workspace? This discards changes made in this session.')) reloadWorkspace()
        }}>Reload saved data</Button>
        <Button onClick={() => {
          if (window.confirm('Reset the workspace to demo data? This replaces all saved users, projects, tasks, activity, and settings.')) resetDemoData()
        }}>Reset demo data</Button>
      </div>
    </section>
  )
}
