import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Brand, NavigationLinks } from './Sidebar'

export function MobileNavigation() {
  const workspaceName = useTaskFlowStore((state) => state.data.settings.workspaceName)
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()

  useEffect(() => { setOpen(false) }, [pathname])

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const onResize = () => { if (query.matches) setOpen(false) }
    query.addEventListener('change', onResize)
    return () => query.removeEventListener('change', onResize)
  }, [])

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (!open) {
      if (element.open) element.close()
      return
    }
    element.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      if (element.open) element.close()
    }
  }, [open])

  return (
    <div className="lg:hidden">
      <Button aria-label="Open navigation" aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen(true)}>
        <Icon name="menu" />
      </Button>
      <dialog
        ref={dialog}
        id="mobile-navigation"
        className="mobile-drawer"
        aria-label="Mobile navigation"
        onCancel={() => setOpen(false)}
        onClose={() => setOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) setOpen(false) }}
      >
        <div className="flex h-full flex-col bg-card p-5">
          <div className="flex items-center justify-between gap-4">
            <Brand onNavigate={() => setOpen(false)} />
            <Button autoFocus aria-label="Close navigation" onClick={() => setOpen(false)}><Icon name="close" /></Button>
          </div>
          <p className="mb-3 mt-8 px-3 text-xs font-medium uppercase tracking-widest text-muted-foreground">Workspace</p>
          <NavigationLinks label="Mobile main navigation" onNavigate={() => setOpen(false)} />
          <p className="mt-auto border-t px-3 pt-5 text-sm text-muted-foreground">{workspaceName} · Frontend demo</p>
        </div>
      </dialog>
    </div>
  )
}
