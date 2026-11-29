import type { Workspace } from '@/types/models'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/ModalDialog'

export function WorkspaceConfirmation({ workspace, onClose, onConfirm }: { workspace: Workspace | null; onClose: () => void; onConfirm: () => void }) {
  return <ModalDialog title={workspace ? 'Replace workspace from backup?' : 'Clear workspace?'} description={workspace
    ? 'This replaces all projects, tasks, saved profiles, activity and preferences in this browser. Export a backup first. This cannot be undone.'
    : 'This permanently deletes all projects, tasks and activity, and removes other saved profiles. Your current profile and workspace preferences are kept. Export a backup first. This cannot be undone.'} onClose={onClose}>
    {workspace && <p className="mt-4 break-words text-sm">{workspace.settings.workspaceName} · {Object.keys(workspace.projects).length} projects · {Object.keys(workspace.tasks).length} tasks · {Object.keys(workspace.users).length} saved profiles</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-2"><Button autoFocus onClick={onClose}>Cancel</Button><Button variant="danger" onClick={onConfirm}>{workspace ? 'Replace workspace' : 'Clear workspace'}</Button></div>
  </ModalDialog>
}
