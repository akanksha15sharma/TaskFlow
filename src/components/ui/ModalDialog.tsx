import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './button'
import { Icon } from './icon'

export function ModalDialog({ title, description, children, onClose }: { title: string; description: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const element = ref.current!
    const trigger = document.activeElement
    const overflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      if (element.open) element.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [])

  return (
    <dialog ref={ref} className="project-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="p-5 sm:p-6">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <h2 id={titleId} className="min-w-0 flex-1 break-words text-xl font-semibold">{title}</h2>
          <Button className="shrink-0" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></Button>
        </div>
        <p id={descriptionId} className="mt-3 break-words text-sm leading-relaxed text-muted-foreground">{description}</p>
        {children}
      </div>
    </dialog>
  )
}
