import { useMemo } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'
import { useToday } from '@/hooks/useToday'
import { selectDashboardContent } from '@/features/dashboard/dashboardSelectors'
import { DashboardStats } from '@/features/dashboard/DashboardStats'
import { DashboardQuickActions } from '@/features/dashboard/DashboardQuickActions'
import { DistributionCharts } from '@/features/dashboard/DistributionCharts'
import { DashboardActivity, DashboardDeadlines, DashboardProjectProgress } from '@/features/dashboard/DashboardPanels'

export function DashboardPage() {
  const data = useTaskFlowStore((state) => state.data)
  const today = useToday()
  const content = useMemo(() => selectDashboardContent(data, today), [data, today])
  return <>
    <PageHeader title="Dashboard" description="Your active work at a glance. Statistics cover all tasks in active projects." actions={<DashboardQuickActions />} />
    {!Object.keys(data.projects).length && <section aria-label="Getting started" className="mb-6 rounded-xl border bg-card p-5"><h2 className="font-semibold">Your workspace is ready</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Start with New project above, then add your first task. Your progress, charts and activity will appear here as you work.</p></section>}
    <DashboardStats stats={content.stats} />
    <DistributionCharts status={content.statusDistribution} priority={content.priorityDistribution} total={content.stats.totalTasks} />
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-6"><DashboardDeadlines tasks={content.deadlines} data={data} today={today} /><DashboardActivity activities={content.recentActivity} data={data} /></div>
      <DashboardProjectProgress projects={content.projects} />
    </div>
  </>
}
