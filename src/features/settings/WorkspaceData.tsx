import { useState } from 'react'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { downloadWorkspaceBackup } from '@/services/workspaceDownload'
import { Button } from '@/components/ui/button'
import type { Feedback } from '@/components/shared/FeedbackMessage'
import { SettingsSection } from './SettingsForms'
import { WorkspaceConfirmation } from './WorkspaceConfirmation'
import { WorkspaceImport } from './WorkspaceImport'

export function WorkspaceData({ onFeedback }: { onFeedback: (feedback: Feedback) => void }) {
  const store = useTaskFlowApi()
  const [clearing, setClearing] = useState(false)
  const [importBusy, setImportBusy] = useState(false)
  return <SettingsSection title="Workspace data">
    <p className="mb-4 text-sm text-muted-foreground">Your work is saved in this browser, without an online account or automatic device sync. Export a backup to keep a copy or move to another browser. Import replaces this workspace after validation and confirmation.</p>
    <div className="flex flex-wrap gap-3"><Button onClick={() => {
      try {
        downloadWorkspaceBackup(store.getState().data)
        onFeedback({ message: 'JSON backup download requested.' })
      } catch { onFeedback({ message: 'Backup download failed. Please try again.', error: true }) }
    }}>Export JSON</Button><Button variant="danger" disabled={importBusy} onClick={() => setClearing(true)}>Clear workspace</Button></div>
    <WorkspaceImport onFeedback={onFeedback} disabled={clearing} onBusyChange={setImportBusy} />
    {clearing && <WorkspaceConfirmation workspace={null} onClose={() => setClearing(false)} onConfirm={() => {
      store.getState().clearWorkspace()
      const saved = store.getState().persistence.status === 'saved'
      onFeedback({ message: `Workspace cleared.${saved ? '' : ' Changes are available in this session but could not be saved.'}`, error: !saved })
      setClearing(false)
    }} />}
  </SettingsSection>
}
