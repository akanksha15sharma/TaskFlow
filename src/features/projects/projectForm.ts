import type { Color, Project, ProjectInput } from '@/types/models'
import type { TaskFlowState } from '@/store/createTaskFlowStore'
import { formatCalendarDate, isCalendarDate } from '@/lib/dates'

export const projectColors: Color[] = ['indigo', 'blue', 'emerald', 'amber', 'rose']
export interface ProjectDraft { name: string; description: string; color: Color; targetDate: string }
export type ProjectFieldErrors = Partial<Record<keyof ProjectDraft, string>>

export function projectDraft(project?: Project): ProjectDraft {
  return { name: project?.name ?? '', description: project?.description ?? '', color: project?.color ?? 'indigo', targetDate: project?.targetDate ?? '' }
}

export function validateProjectDraft(draft: ProjectDraft): ProjectFieldErrors {
  const errors: ProjectFieldErrors = {}
  if (!draft.name.trim()) errors.name = 'Enter a project name.'
  else if (draft.name.trim().length > 80) errors.name = 'Use 80 characters or fewer.'
  if (draft.description.trim().length > 2000) errors.description = 'Use 2,000 characters or fewer.'
  if (!projectColors.includes(draft.color)) errors.color = 'Choose a project color.'
  if (draft.targetDate && !isCalendarDate(draft.targetDate)) errors.targetDate = 'Choose a valid target date.'
  return errors
}

type Submission = { ok: true; id: string } | { ok: false; errors: ProjectFieldErrors; message?: string }

// Used by the form and tested against real store instances.
export function submitProjectDraft(actions: Pick<TaskFlowState, 'createProject' | 'updateProject'>, draft: ProjectDraft, projectId?: string): Submission {
  const errors = validateProjectDraft(draft)
  if (Object.keys(errors).length) return { ok: false, errors }
  const input: ProjectInput = { name: draft.name.trim(), description: draft.description.trim(), color: draft.color, targetDate: draft.targetDate || null }
  if (projectId !== undefined) {
    const result = actions.updateProject(projectId, input)
    return result.ok ? { ok: true, id: projectId } : { ok: false, errors: {}, message: result.error }
  }
  const result = actions.createProject(input)
  return result.ok ? { ok: true, id: result.value } : { ok: false, errors: {}, message: result.error }
}

export function formatProjectDate(value: string | null): string {
  if (value === null) return 'No target date'
  return formatCalendarDate(value)
}
