import { useState, type FormEvent } from 'react'
import type { User } from '@/types/models'
import { useTaskFlowApi, useTaskFlowStore } from '@/store/useTaskFlowStore'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/ModalDialog'
import type { Feedback } from '@/components/shared/FeedbackMessage'

function SavedProfileForm({ user, references, onFeedback }: { user: User; references: number; onFeedback: (feedback: Feedback) => void }) {
  const store = useTaskFlowApi()
  const [name, setName] = useState(user.name)
  const [color, setColor] = useState(user.avatarColor)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = store.getState().updateUser(user.id, { name, avatarColor: color })
    if (!result.ok) { setError(result.error); return }
    setError(''); onFeedback({ message: 'Saved profile updated. Existing assignments and activity are preserved.' })
  }
  return <>
    <form noValidate onSubmit={submit} className="space-y-3 border-t pt-4">
      <div><label htmlFor={`saved-name-${user.id}`} className="field-label">Profile name</label><input id={`saved-name-${user.id}`} className="field-input" required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></div>
      <div><label htmlFor={`saved-color-${user.id}`} className="field-label">Avatar color</label><select id={`saved-color-${user.id}`} className="field-input" value={color} onChange={e => setColor(e.target.value as User['avatarColor'])}>{['indigo', 'blue', 'emerald', 'amber', 'rose'].map(value => <option key={value} value={value}>{value}</option>)}</select></div>
      <p id={`saved-references-${user.id}`} className="text-xs text-muted-foreground">{references ? `Used by ${references} task or activity records. Rename it to keep those references; removal is unavailable while it is in use.` : 'Not used by any task or activity. You can remove this profile.'}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button type="submit">Save profile</Button><Button variant="danger" disabled={references > 0} aria-describedby={`saved-references-${user.id}`} onClick={() => setRemoving(true)}>Remove profile</Button></div>
    </form>
    {removing && <ModalDialog title={`Remove ${user.name}?`} description="This removes the unused local profile from this browser's workspace. It cannot be undone." onClose={() => setRemoving(false)}><div className="mt-6 flex justify-end gap-2"><Button autoFocus onClick={() => setRemoving(false)}>Cancel</Button><Button variant="danger" onClick={() => {
      const result = store.getState().deleteUser(user.id)
      if (!result.ok) { setError(result.error); setRemoving(false); return }
      onFeedback({ message: 'Saved profile removed.' })
    }}>Remove profile</Button></div></ModalDialog>}
  </>
}

export function SavedProfiles({ onFeedback }: { onFeedback: (feedback: Feedback) => void }) {
  const data = useTaskFlowStore(state => state.data)
  const others = Object.values(data.users).filter(user => user.id !== data.settings.currentUserId)
  if (!others.length) return null
  return <details className="rounded-xl border bg-card p-5"><summary className="cursor-pointer rounded-sm font-semibold">Other saved profiles</summary><p className="my-4 text-sm leading-relaxed text-muted-foreground">These local records were retained from your saved workspace or backup. They are not online accounts. Rename them to match your records, or remove unused profiles. Assignments and activity are kept.</p><div className="space-y-5">{others.map(user => <SavedProfileForm key={`${user.id}:${user.name}:${user.avatarColor}`} user={user} references={Object.values(data.tasks).filter(task => task.assigneeId === user.id).length + Object.values(data.activities).filter(activity => activity.actorId === user.id).length} onFeedback={onFeedback} />)}</div></details>
}
