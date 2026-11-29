import { useEffect, useRef, useState } from 'react'
import type { Workspace } from '@/types/models'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { MAX_BACKUP_BYTES, parseWorkspaceBackup } from '@/services/storage'
import { downloadWorkspaceBackup } from '@/services/workspaceDownload'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/ModalDialog'
import type { Feedback } from '@/components/shared/FeedbackMessage'
import { SettingsSection } from './SettingsForms'

export function WorkspaceConfirmation({ workspace, onClose, onConfirm }: { workspace: Workspace | null; onClose: () => void; onConfirm: () => void }) {
  return <ModalDialog title={workspace ? 'Replace workspace from backup?' : 'Reset demo data?'} description="This replaces all projects, tasks, users, activity and preferences in this browser. Export a backup first if you want to keep the current workspace. This cannot be undone." onClose={onClose}>
    {workspace && <p className="mt-4 break-words text-sm">{workspace.settings.workspaceName} · {Object.keys(workspace.projects).length} projects · {Object.keys(workspace.tasks).length} tasks · {Object.keys(workspace.users).length} users</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-2"><Button autoFocus onClick={onClose}>Cancel</Button><Button variant="danger" onClick={onConfirm}>{workspace ? 'Replace workspace' : 'Reset demo data'}</Button></div>
  </ModalDialog>
}

export function WorkspaceData({ onFeedback }: { onFeedback: (feedback: Feedback) => void }) {
  const store = useTaskFlowApi()
  const request = useRef(0)
  useEffect(() => () => { request.current += 1 }, [])
  const [reading, setReading] = useState(false)
  const [pending, setPending] = useState<{ workspace: Workspace | null } | null>(null)
  return <SettingsSection title="Workspace data">
    <p className="mb-4 text-sm text-muted-foreground">Export includes every project, task, user, activity and preference. Import replaces the whole workspace after validation and confirmation.</p>
    <div className="flex flex-wrap gap-3"><Button onClick={() => {
      try {
        downloadWorkspaceBackup(store.getState().data)
        onFeedback({ message: 'JSON backup download requested.' })
      } catch { onFeedback({ message: 'Backup download failed. Please try again.', error: true }) }
    }}>Export JSON</Button><Button variant="danger" disabled={reading} onClick={() => setPending({ workspace: null })}>Reset demo data</Button></div>
    <div className="mt-5"><label htmlFor="workspace-import" className="field-label">Import JSON backup (maximum 5 MB)</label><input aria-busy={reading} id="workspace-import" className="field-input" type="file" accept=".json,application/json" disabled={reading || !!pending} onChange={async (event) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) return
      const token = ++request.current
      setReading(true)
      try {
        if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup must be 5 MB or smaller.')
        const workspace = parseWorkspaceBackup(await file.text())
        if (token === request.current) setPending({ workspace })
      } catch (error) { if (token === request.current) onFeedback({ message: error instanceof Error ? error.message : 'Backup could not be read.', error: true }) }
      finally { if (token === request.current) setReading(false) }
    }} />{reading && <p role="status" className="mt-2 text-sm">Validating backup…</p>}</div>
    {pending && <WorkspaceConfirmation workspace={pending.workspace} onClose={() => setPending(null)} onConfirm={() => {
      if (pending.workspace) {
        const result = store.getState().replaceWorkspace(pending.workspace)
        if (!result.ok) { onFeedback({ message: result.error, error: true }); setPending(null); return }
      } else store.getState().resetDemoData()
      const saved = store.getState().persistence.status === 'saved'
      onFeedback({ message: `${pending.workspace ? 'Backup imported.' : 'Demo data reset.'}${saved ? '' : ' Changes are available in this session but could not be saved.'}`, error: !saved })
      setPending(null)
    }} />}
  </SettingsSection>
}
