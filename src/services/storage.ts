import type { Workspace } from '@/types/models'
import { parseWorkspace } from '@/lib/validation'

export const WORKSPACE_STORAGE_KEY = 'taskflow.workspace'
export const SCHEMA_VERSION = 1

export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export type PersistenceStatus = 'saved' | 'unsaved' | 'invalid' | 'unavailable' | 'temporary'
export interface PersistenceState {
  status: PersistenceStatus
  message: string
}

export type LoadResult = { kind: 'loaded'; data: Workspace } | { kind: 'empty' } | { kind: 'invalid' | 'unavailable'; message: string }

export function browserStorage(): StorageLike | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

export function loadWorkspace(storage: StorageLike | null): LoadResult {
  let raw: string | null
  try {
    if (!storage) throw new Error('Storage is unavailable.')
    raw = storage.getItem(WORKSPACE_STORAGE_KEY)
  } catch {
    return { kind: 'unavailable', message: 'Saved data could not be read. Changes stay in this session until you reload or reset the workspace.' }
  }
  if (raw === null) return { kind: 'empty' }
  try {
    return { kind: 'loaded', data: parseWorkspaceSnapshot(raw) }
  } catch {
    return { kind: 'invalid', message: 'Saved data is invalid or uses an unsupported version. It has been preserved; changes stay in temporary session data.' }
  }
}

export function saveWorkspace(storage: StorageLike | null, data: Workspace): PersistenceState {
  try {
    if (!storage) throw new Error('Storage is unavailable.')
    storage.setItem(WORKSPACE_STORAGE_KEY, serializeWorkspace(data, false))
    return { status: 'saved', message: '' }
  } catch {
    return { status: 'unsaved', message: 'Changes are available in this session but could not be saved. Free browser storage or retry saving.' }
  }
}

// Import and persistence deliberately share one format and validator.
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024
export function parseWorkspaceBackup(raw: string): Workspace {
  if (new Blob([raw]).size > MAX_BACKUP_BYTES) throw new Error('Backup must be 5 MB or smaller.')
  return parseWorkspaceSnapshot(raw)
}

// Saved workspaces have the same schema but are bounded by browser quota, not
// the user-file import limit. A successful save must remain reloadable.
export function parseWorkspaceSnapshot(raw: string): Workspace {
  let envelope: unknown
  try { envelope = JSON.parse(raw) } catch { throw new Error('The backup is not valid JSON.') }
  if (!envelope || typeof envelope !== 'object' || !('schemaVersion' in envelope) || envelope.schemaVersion !== SCHEMA_VERSION || !('data' in envelope)) throw new Error('Unsupported backup version or format.')
  return parseWorkspace(envelope.data)
}
export function serializeWorkspace(data: Workspace, pretty = true): string {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, data: parseWorkspace(data) }, null, pretty ? 2 : undefined)
}
