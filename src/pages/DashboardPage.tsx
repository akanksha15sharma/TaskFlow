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
    <DashboardStats stats={content.stats} />
    <DistributionCharts status={content.statusDistribution} priority={content.priorityDistribution} total={content.stats.totalTasks} />
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-6"><DashboardDeadlines tasks={content.deadlines} data={data} today={today} /><DashboardActivity activities={content.recentActivity} data={data} /></div>
      <DashboardProjectProgress projects={content.projects} />
    </div>
  </>
}
