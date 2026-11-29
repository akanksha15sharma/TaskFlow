import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function PlaceholderSection({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        {children && <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div>}
      </CardContent>
    </Card>
  )
}
