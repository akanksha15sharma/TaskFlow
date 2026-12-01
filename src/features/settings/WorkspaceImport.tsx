import { useEffect, useRef, useState } from 'react'
import type { Workspace } from '@/types/models'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { prepareWorkspaceImport } from '@/services/workspaceImport'
import type { Feedback } from '@/components/shared/FeedbackMessage'
import { WorkspaceConfirmation } from './WorkspaceConfirmation'

export function WorkspaceImport({ onFeedback, disabled = false, onBusyChange }: { onFeedback: (feedback: Feedback) => void; disabled?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const store = useTaskFlowApi()
  const request = useRef(0)
  useEffect(() => () => { request.current += 1 }, [])
  const [reading, setReading] = useState(false)
  const [pending, setPending] = useState<Workspace | null>(null)
  useEffect(() => { onBusyChange?.(reading || pending !== null) }, [reading, pending, onBusyChange])
  useEffect(() => () => { onBusyChange?.(false) }, [onBusyChange])
  return <>
    <div className="mt-5"><label htmlFor="workspace-import" className="field-label">Import JSON backup (maximum 5 MB)</label><input aria-busy={reading} id="workspace-import" className="field-input" type="file" accept=".json,application/json" disabled={disabled || reading || !!pending} onChange={async (event) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) return
      const token = ++request.current
      setReading(true)
      try {
        const workspace = await prepareWorkspaceImport(file, () => store.getState().data)
        if (token === request.current) setPending(workspace)
      } catch (error) { if (token === request.current) onFeedback({ message: error instanceof Error ? error.message : 'Backup could not be read.', error: true }) }
      finally { if (token === request.current) setReading(false) }
    }} />{reading && <p role="status" className="mt-2 text-sm">Validating backup…</p>}</div>
    {pending && <WorkspaceConfirmation workspace={pending} onClose={() => setPending(null)} onConfirm={() => {
      const result = store.getState().replaceWorkspace(pending)
      if (!result.ok) { onFeedback({ message: result.error, error: true }); setPending(null); return }
      const saved = store.getState().persistence.status === 'saved'
      onFeedback({ message: `Backup imported.${saved ? '' : ' Changes are available in this session but could not be saved.'}`, error: !saved })
      setPending(null)
    }} />}
  </>
}
