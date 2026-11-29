import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Project } from '@/types/models'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { projectColors, projectDraft, submitProjectDraft, type ProjectDraft, type ProjectFieldErrors } from './projectForm'

export function ProjectFormDialog({ project, onClose, onSaved }: { project?: Project; onClose: () => void; onSaved: (id: string) => void }) {
  const store = useTaskFlowApi()
  const [draft, setDraft] = useState(() => projectDraft(project))
  const [errors, setErrors] = useState<ProjectFieldErrors>({})
  const [message, setMessage] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const prefix = useId()
  const id = (field: keyof ProjectDraft) => `${prefix}-${field}`

  useEffect(() => {
    if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = submitProjectDraft(store.getState(), draft, project?.id)
    if (!result.ok) { setErrors(result.errors); setMessage(result.message ?? ''); return }
    onSaved(result.id)
  }

  function fieldProps(field: keyof ProjectDraft) {
    return { id: id(field), name: field, 'aria-invalid': !!errors[field], 'aria-describedby': errors[field] ? `${id(field)}-error` : undefined }
  }
  const error = (field: keyof ProjectDraft) => errors[field] && <p id={`${id(field)}-error`} className="mt-1 text-sm text-destructive">{errors[field]}</p>

  return (
    <ModalDialog title={project ? 'Edit project' : 'New project'} description="Give your project a name, a short description, and an optional target date." onClose={onClose}>
      <form ref={form} noValidate onSubmit={submit} className="mt-5 space-y-4">
        {message && <p role="alert" className="rounded-lg border p-3 text-sm text-destructive">{message}</p>}
        <div><label htmlFor={id('name')} className="field-label">Name <span aria-hidden="true">*</span></label><input {...fieldProps('name')} autoFocus required maxLength={80} className="field-input" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />{error('name')}</div>
        <div><label htmlFor={id('description')} className="field-label">Description</label><textarea {...fieldProps('description')} rows={4} maxLength={2000} className="field-input resize-y" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />{error('description')}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor={id('color')} className="field-label">Color</label><select {...fieldProps('color')} className="field-input capitalize" value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value as ProjectDraft['color'] })}>{projectColors.map((color) => <option key={color} value={color}>{color[0].toUpperCase() + color.slice(1)}</option>)}</select>{error('color')}</div>
          <div><label htmlFor={id('targetDate')} className="field-label">Target date <span className="font-normal text-muted-foreground">(optional)</span></label><input {...fieldProps('targetDate')} type="date" className="field-input" value={draft.targetDate} onChange={(event) => setDraft({ ...draft, targetDate: event.target.value })} />{error('targetDate')}</div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">{project ? 'Save changes' : 'Create project'}</Button></div>
      </form>
    </ModalDialog>
  )
}
