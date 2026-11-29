import { useEffect, type ReactNode } from 'react'

export function PageHeader({ title, description, breadcrumbs, actions }: { title: string; description: string; breadcrumbs?: ReactNode; actions?: ReactNode }) {
  useEffect(() => { document.title = `${title} | TaskFlow` }, [title])

  return (
    <div className="mb-7">
      {breadcrumbs && <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{breadcrumbs}</nav>}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-2xl whitespace-pre-wrap break-words text-base leading-relaxed text-muted-foreground">{description}</p>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
