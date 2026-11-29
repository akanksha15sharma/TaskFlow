import type { TaskStatus } from '@/types/models'
import type { TaskFlowState } from '@/store/createTaskFlowStore'
import { statusLabels, taskStatuses } from '@/lib/taskDisplay'
import { byId } from '@/lib/validation'

export const columnId = (status: TaskStatus) => `kanban-column:${status}`
export function columnStatus(id: unknown): TaskStatus | undefined {
  return taskStatuses.find((status) => columnId(status) === id)
}

export interface BoardDrag {
  taskId: string
  projectId: string
  sourceStatus: TaskStatus
}
export interface BoardDropResult {
  kind: 'moved' | 'ignored' | 'rejected'
  message: string
  status?: TaskStatus
}

// Toolkit events delegate here with the latest store snapshot, not drag-start data.
export function applyBoardDrop(actions: Pick<TaskFlowState, 'data' | 'changeTaskStatus'>, projectId: string, drag: BoardDrag, overId: unknown): BoardDropResult {
  const target = columnStatus(overId)
  if (!target) return { kind: 'ignored', message: 'Move cancelled. The task was not dropped in a status column.' }
  const project = byId(actions.data.projects, projectId)
  const task = byId(actions.data.tasks, drag.taskId)
  if (!project || !task) return { kind: 'rejected', message: 'The task or project no longer exists. Nothing was moved.' }
  if (drag.projectId !== projectId || task.projectId !== projectId) return { kind: 'rejected', message: 'Tasks can only be moved within their own project.' }
  if (project.archivedAt !== null) return { kind: 'rejected', message: 'Restore the archived project before moving its tasks.' }
  if (task.status !== drag.sourceStatus) return { kind: 'rejected', message: 'The task status changed during the drag. Start the move again.' }
  if (task.status === target) return { kind: 'ignored', message: `The task is already ${statusLabels[target]}. Nothing changed.` }
  const result = actions.changeTaskStatus(task.id, target)
  return result.ok ? { kind: 'moved', status: target, message: `Task moved to ${statusLabels[target]}.` } : { kind: 'rejected', message: result.error }
}

interface Rect { left: number; top: number; width: number; height: number }
interface Coordinates { x: number; y: number }

// One Left/Right key selects the adjacent column, including an empty column.
export function adjacentColumnCoordinates(code: string, from: TaskStatus, current: Coordinates, collision: Rect, rects: Partial<Record<TaskStatus, Rect>>): Coordinates | undefined {
  const direction = code === 'ArrowRight' ? 1 : code === 'ArrowLeft' ? -1 : 0
  if (!direction) return undefined
  const target = taskStatuses[taskStatuses.indexOf(from) + direction]
  const rect = target && rects[target]
  if (!rect) return undefined
  return { x: current.x + rect.left + rect.width / 2 - collision.left - collision.width / 2, y: current.y + rect.top + rect.height / 2 - collision.top - collision.height / 2 }
}
