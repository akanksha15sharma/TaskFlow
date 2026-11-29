import { useRef, useState, type ReactNode } from 'react'
import type { Settings, User } from '@/types/models'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { Button } from '@/components/ui/button'
import type { Feedback } from '@/components/shared/FeedbackMessage'

export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border bg-card p-5"><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</section>
}

export function ProfileForm({ user, onFeedback }: { user: User; onFeedback: (feedback: Feedback) => void }) {
  const store = useTaskFlowApi()
  const [error, setError] = useState('')
  const summary = useRef<HTMLParagraphElement>(null)
  const [name, setName] = useState(user.name)
  const [avatarColor, setColor] = useState(user.avatarColor)
  return <SettingsSection title="Profile"><form className="space-y-4" onSubmit={(event) => {
    event.preventDefault()
    const result = store.getState().updateUser(user.id, { name, avatarColor })
    if (!result.ok) { setError(result.error); requestAnimationFrame(() => summary.current?.focus()); return }
    setError(''); onFeedback({ message: 'Profile updated.' })
  }}>
    {error && <p ref={summary} tabIndex={-1} role="alert" className="rounded-lg border p-3 text-sm text-destructive">{error}</p>}
    <div><label htmlFor="profile-name" className="field-label">Display name</label><input id="profile-name" className="field-input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>
    <div><label htmlFor="profile-color" className="field-label">Avatar color</label><select id="profile-color" className="field-input" value={avatarColor} onChange={(e) => setColor(e.target.value as User['avatarColor'])}>{['indigo', 'blue', 'emerald', 'amber', 'rose'].map((color) => <option key={color} value={color}>{color}</option>)}</select></div>
    <Button type="submit" variant="primary">Save profile</Button>
  </form></SettingsSection>
}

export function PreferencesForm({ settings, onFeedback }: { settings: Settings; onFeedback: (feedback: Feedback) => void }) {
  const store = useTaskFlowApi()
  const [error, setError] = useState('')
  const summary = useRef<HTMLParagraphElement>(null)
  const [workspaceName, setName] = useState(settings.workspaceName)
  const [defaultTaskView, setView] = useState(settings.defaultTaskView)
  return <SettingsSection title="Workspace preferences"><form className="space-y-4" onSubmit={(event) => {
    event.preventDefault()
    const result = store.getState().updateSettings({ workspaceName, defaultTaskView })
    if (!result.ok) { setError(result.error); requestAnimationFrame(() => summary.current?.focus()); return }
    setError(''); onFeedback({ message: 'Workspace preferences updated.' })
  }}>
    {error && <p ref={summary} tabIndex={-1} role="alert" className="rounded-lg border p-3 text-sm text-destructive">{error}</p>}
    <div><label htmlFor="workspace-name" className="field-label">Workspace name</label><input id="workspace-name" className="field-input" required maxLength={80} value={workspaceName} onChange={(e) => setName(e.target.value)} /></div>
    <div><label htmlFor="default-task-view" className="field-label">Default project task view</label><select id="default-task-view" className="field-input" value={defaultTaskView} onChange={(e) => setView(e.target.value as Settings['defaultTaskView'])}><option value="list">List</option><option value="board">Kanban board</option></select><p className="mt-2 text-sm text-muted-foreground">Used when a project task URL has no explicit view. My Tasks always uses a list.</p></div>
    <Button type="submit" variant="primary">Save preferences</Button>
  </form></SettingsSection>
}
