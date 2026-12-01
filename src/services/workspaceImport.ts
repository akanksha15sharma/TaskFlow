import type { Workspace } from '@/types/models'
import { MAX_BACKUP_BYTES, parseWorkspaceBackup } from './storage'

type BackupFile = Pick<File, 'size' | 'text'>

// Reading a file is asynchronous. Do not offer to replace a workspace that
// changed while that read was in flight; require a fresh selection instead.
export async function prepareWorkspaceImport(file: BackupFile, getWorkspace: () => Workspace): Promise<Workspace> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup must be 5 MB or smaller.')
  const original = getWorkspace()
  const candidate = parseWorkspaceBackup(await file.text())
  if (getWorkspace() !== original) throw new Error('Your workspace changed while the backup was being read. Select the file again to review the replacement.')
  return candidate
}
