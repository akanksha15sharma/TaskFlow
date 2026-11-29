import type { Workspace } from '@/types/models'
import { serializeWorkspace } from './storage'

export function downloadWorkspaceBackup(data: Workspace): void {
  const blob = new Blob([serializeWorkspace(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'taskflow-backup.json'
    anchor.click()
  } finally {
    // Let the browser consume the URL before releasing its memory.
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
