import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Project, Task, TaskStatus } from '@/types/models'
import { useTaskFlowApi, useTaskFlowStore } from '@/store/useTaskFlowStore'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { Button } from '@/components/ui/button'
import { priorityLabels, statusLabels, taskPriorities, taskStatuses } from '@/lib/taskDisplay'
import { submitTaskDraft, taskDraft, type TaskDraft, type TaskFieldErrors } from './taskForm'

export function TaskFormDialog({ project, task, initialStatus, onClose, onSaved }: { project: Project; task?: Task; initialStatus?: TaskStatus; onClose: () => void; onSaved: (id: string) => void }) {
  const store = useTaskFlowApi()
  const users = useTaskFlowStore((state) => state.data.users)
  const currentUserId = useTaskFlowStore((state) => state.data.settings.currentUserId)
  const [draft, setDraft] = useState(() => taskDraft(task, initialStatus, currentUserId))
  const [errors, setErrors] = useState<TaskFieldErrors>({})
  const [message, setMessage] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const prefix = useId()
  const id = (field: keyof TaskDraft) => `${prefix}-${field}`
  useEffect(() => { if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus() }, [errors])
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = submitTaskDraft(store.getState(), draft, project.id, task?.id)
    if (!result.ok) { setErrors(result.errors); setMessage(result.message ?? ''); return }
    onSaved(result.id)
  }
  function props(field: keyof TaskDraft) { return { id: id(field), name: field, 'aria-invalid': !!errors[field], 'aria-describedby': errors[field] ? `${id(field)}-error` : undefined } }
  const error = (field: keyof TaskDraft) => errors[field] && <p id={`${id(field)}-error`} className="mt-1 text-sm text-destructive">{errors[field]}</p>
  return (
    <ModalDialog title={task ? 'Edit task' : 'New task'} description={`Project: ${project.name}. Add the details needed to plan and track this work.`} onClose={onClose}>
      <form ref={form} noValidate onSubmit={submit} className="mt-5 space-y-4">
        {message && <p role="alert" className="rounded-lg border p-3 text-sm text-destructive">{message}</p>}
        <div><label htmlFor={id('title')} className="field-label">Title <span aria-hidden="true">*</span></label><input {...props('title')} autoFocus required maxLength={120} className="field-input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />{error('title')}</div>
        <div><label htmlFor={id('description')} className="field-label">Description</label><textarea {...props('description')} rows={3} maxLength={2000} className="field-input resize-y" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />{error('description')}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor={id('status')} className="field-label">Status</label><select {...props('status')} className="field-input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as TaskDraft['status'] })}>{taskStatuses.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}</select>{error('status')}</div>
          <div><label htmlFor={id('priority')} className="field-label">Priority</label><select {...props('priority')} className="field-input" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as TaskDraft['priority'] })}>{taskPriorities.map((p) => <option key={p} value={p}>{priorityLabels[p]}</option>)}</select>{error('priority')}</div>
          <div><label htmlFor={id('assigneeId')} className="field-label">Assignee</label><select {...props('assigneeId')} className="field-input" value={draft.assigneeId} onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value })}><option value="">Unassigned</option>{Object.values(users).map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select>{error('assigneeId')}</div>
          <div><label htmlFor={id('dueDate')} className="field-label">Due date <span className="font-normal text-muted-foreground">(optional)</span></label><input {...props('dueDate')} type="date" className="field-input" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} />{error('dueDate')}</div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">{task ? 'Save changes' : 'Create task'}</Button></div>
      </form>
    </ModalDialog>
  )
}
