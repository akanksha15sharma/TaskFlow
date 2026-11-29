import { useState } from 'react'
import type { Task } from '@/types/models'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { Button } from '@/components/ui/button'
import type { Feedback } from '@/components/shared/FeedbackMessage'

export function TaskDeleteDialog({ task, error, onClose, onConfirm }: { task: Task; error: string; onClose: () => void; onConfirm: () => void }) {
  return <ModalDialog title={`Delete ${task.title}?`} description="This permanently removes the task and its task-specific activity. A deletion entry will remain in the project history. This cannot be undone." onClose={onClose}>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-2"><Button autoFocus onClick={onClose}>Cancel</Button><Button variant="danger" onClick={onConfirm}>Delete task</Button></div>
  </ModalDialog>
}

export function TaskActions({ task, readOnly, onEdit, onFeedback, onDeleted }: { task: Task; readOnly: boolean; onEdit: () => void; onFeedback: (feedback: Feedback) => void; onDeleted?: () => void }) {
  const store = useTaskFlowApi()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  if (readOnly) return <span className="text-sm text-muted-foreground">Read-only</span>
  return <>
    <div className="flex flex-wrap gap-2"><Button onClick={onEdit} aria-label={`Edit ${task.title}`}>Edit</Button><Button onClick={() => { setError(''); setConfirming(true) }} aria-label={`Delete ${task.title}`}>Delete</Button></div>
    {confirming && <TaskDeleteDialog task={task} error={error} onClose={() => setConfirming(false)} onConfirm={() => {
      const result = store.getState().deleteTask(task.id)
      if (!result.ok) { setError(result.error); return }
      setConfirming(false)
      onFeedback({ message: 'Task deleted.' })
      onDeleted?.()
    }} />}
  </>
}
