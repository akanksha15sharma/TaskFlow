import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import type { WorkspaceSetup } from '@/data/personalWorkspace'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { PageHeader } from '@/components/layout/PageHeader'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { WorkspaceImport } from '@/features/settings/WorkspaceImport'

export function WorkspaceOnboarding() {
  const store = useTaskFlowApi()
  const [draft, setDraft] = useState<WorkspaceSetup>({ name: '', workspaceName: '', avatarColor: 'indigo' })
  const [errors, setErrors] = useState<Partial<Record<'name' | 'workspaceName', string>>>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => { if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus() }, [errors])

  function submit(event: FormEvent) {
    event.preventDefault()
    const next: typeof errors = {}
    if (!draft.name.trim() || draft.name.trim().length > 80) next.name = 'Enter your name using 1–80 characters.'
    if (!draft.workspaceName.trim() || draft.workspaceName.trim().length > 80) next.workspaceName = 'Enter a workspace name using 1–80 characters.'
    setErrors(next)
    if (Object.keys(next).length) return
    const result = store.getState().completeOnboarding(draft)
    if (!result.ok) setFeedback({ message: result.error, error: true })
  }

  return <div className="mx-auto max-w-xl">
    <div className="mb-8 flex items-center gap-3 font-semibold"><span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"><Icon name="check" /></span>TaskFlow</div>
    <PageHeader title="Set up your workspace" description="Give your personal workspace a name and make it yours. Start with a clean slate, then add the projects and tasks that matter to you." />
    <p className="mb-6 text-sm leading-relaxed text-muted-foreground">No sign-up required. Your work stays in this browser. Export backups in Settings to keep a copy or move to another device.</p>
    <FeedbackMessage feedback={feedback} />
    <form ref={form} noValidate onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
      <div><label htmlFor="setup-name" className="field-label">Your name</label><input id="setup-name" autoComplete="name" autoFocus required maxLength={80} className="field-input" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'setup-name-error' : undefined} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />{errors.name && <p id="setup-name-error" className="mt-2 text-sm text-destructive">{errors.name}</p>}</div>
      <div><label htmlFor="setup-workspace" className="field-label">Workspace name</label><input id="setup-workspace" required maxLength={80} className="field-input" aria-invalid={!!errors.workspaceName} aria-describedby={errors.workspaceName ? 'setup-workspace-error' : 'setup-workspace-help'} value={draft.workspaceName} onChange={e => setDraft({ ...draft, workspaceName: e.target.value })} />{errors.workspaceName ? <p id="setup-workspace-error" className="mt-2 text-sm text-destructive">{errors.workspaceName}</p> : <p id="setup-workspace-help" className="mt-2 text-xs text-muted-foreground">You can change your profile and workspace name later in Settings.</p>}</div>
      <div><label htmlFor="setup-color" className="field-label">Avatar color</label><select id="setup-color" className="field-input" value={draft.avatarColor} onChange={e => setDraft({ ...draft, avatarColor: e.target.value as WorkspaceSetup['avatarColor'] })}>{['indigo', 'blue', 'emerald', 'amber', 'rose'].map(color => <option key={color} value={color}>{color}</option>)}</select></div>
      <Button type="submit" variant="primary" className="w-full">Create workspace</Button>
    </form>
    <details className="mt-6 rounded-xl border bg-card p-5"><summary className="cursor-pointer rounded-sm text-sm font-medium">Restore a backup instead</summary><p className="mt-3 text-sm text-muted-foreground">Import an existing TaskFlow backup to restore its profile, preferences, projects and tasks.</p><WorkspaceImport onFeedback={setFeedback} /></details>
  </div>
}
