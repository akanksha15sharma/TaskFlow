import { useEffect, useRef } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'

export function RouteLoading({ initial = false }: { initial?: boolean }) {
  return <p role="status" aria-live="polite" className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">{initial ? 'Opening TaskFlow…' : 'Loading page…'}</p>
}

export function RouteErrorPage() {
  const error = useRouteError()
  return <PageLoadError missing={isRouteErrorResponse(error) && error.status === 404} />
}

export function PageLoadError({ missing = false }: { missing?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${missing ? 'Page not found' : 'Page error'} | TaskFlow`
    heading.current?.focus()
  }, [missing])
  return <section aria-label="Page error" className="mx-auto max-w-3xl rounded-xl border bg-card p-6">
    <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">{missing ? 'Page not found' : 'This page could not be opened'}</h1>
    <p className="mt-3 text-sm text-muted-foreground">{missing ? 'Check the address or return to your projects.' : 'Try opening your projects, or reload to retry. Changes that could not be saved may be lost on reload.'}</p>
    <div className="mt-5 flex flex-wrap items-center gap-3"><Link className="text-link" to="/projects">Browse Projects</Link><Button onClick={() => window.location.reload()}>Reload application</Button></div>
  </section>
}
