import { useId } from 'react'
import type { selectProjectStats } from '@/store/selectors'

export function ProjectProgress({ stats, name }: { stats: ReturnType<typeof selectProjectStats>; name: string }) {
  const caption = useId()
  return (
    <div>
      <div className="mb-2 flex justify-between gap-3 text-sm"><span className="font-medium">Progress</span><span>{stats.progress}%</span></div>
      <progress className="project-progress" value={stats.progress} max={100} aria-label={`${name} completion`} aria-describedby={caption} />
      <p id={caption} className="mt-2 text-sm text-muted-foreground">{stats.total ? `${stats.done} of ${stats.total} tasks complete` : 'No tasks yet'}</p>
    </div>
  )
}
