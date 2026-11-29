import type { CSSProperties, ReactElement } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import type { DistributionItem } from './dashboardSelectors'
import { DistributionTable } from './DistributionTable'

interface ChartSize { width?: number; height?: number; style?: CSSProperties }
const tooltipStyle = { backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)', border: '1px solid var(--border)', borderRadius: 8 }
const validSize = (width: number, height: number) => Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0

export function StatusDistributionChart({ data, total, width = 320, height = 240, style }: ChartSize & { data: DistributionItem[]; total: number }) {
  if (!validSize(width, height)) return null
  return <PieChart width={width} height={height} style={style} accessibilityLayer={false}>
    <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="55%" outerRadius="80%" paddingAngle={2} isAnimationActive={false} rootTabIndex={-1} stroke="var(--card)">{data.map((row) => <Cell key={row.key} fill={row.color} />)}</Pie>
    <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: 'var(--popover-foreground)' }} />
    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill="var(--foreground)" fontSize={24} fontWeight={600}>{total}</text>
  </PieChart>
}

export function PriorityDistributionChart({ data, width = 320, height = 240, style }: ChartSize & { data: DistributionItem[] }) {
  if (!validSize(width, height)) return null
  return <BarChart width={width} height={height} style={style} data={data} accessibilityLayer={false} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
    <CartesianGrid vertical={false} stroke="var(--border)" />
    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
    <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={28} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
    <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: 'var(--popover-foreground)' }} cursor={{ fill: 'var(--muted)' }} />
    <Bar dataKey="value" name="Tasks" radius={[4, 4, 0, 0]} isAnimationActive={false}>{data.map((row) => <Cell key={row.key} fill={row.color} />)}</Bar>
  </BarChart>
}

function ChartFrame({ children }: { children: ReactElement }) {
  // Reserve height and contain the initial SVG before ResizeObserver measures.
  return <div aria-hidden="true" className="h-60 w-full overflow-hidden"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 240 }}>{children}</ResponsiveContainer></div>
}

export function DistributionCharts({ status, priority, total }: { status: DistributionItem[]; priority: DistributionItem[]; total: number }) {
  return <section aria-label="Task distribution charts" className="mb-6 grid gap-6 md:grid-cols-2">
    <Card className="min-w-0"><CardHeader><CardTitle>Tasks by status</CardTitle></CardHeader><CardContent>
      <p className="mb-3 text-sm text-muted-foreground">All task statuses in active projects.</p>
      {total > 0 ? <ChartFrame><StatusDistributionChart data={status} total={total} /></ChartFrame> : <p className="rounded-lg bg-muted p-5 text-sm text-muted-foreground">No tasks in active projects yet.</p>}
      <DistributionTable rows={status} title="Tasks by status" total={total} />
    </CardContent></Card>
    <Card className="min-w-0"><CardHeader><CardTitle>Tasks by priority</CardTitle></CardHeader><CardContent>
      <p className="mb-3 text-sm text-muted-foreground">Priority across all tasks in active projects.</p>
      {total > 0 ? <ChartFrame><PriorityDistributionChart data={priority} /></ChartFrame> : <p className="rounded-lg bg-muted p-5 text-sm text-muted-foreground">No tasks in active projects yet.</p>}
      <DistributionTable rows={priority} title="Tasks by priority" total={total} />
    </CardContent></Card>
  </section>
}
