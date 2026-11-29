import type { ComponentType } from 'react'
import { PageLoadError } from '@/components/shared/RouteFeedback'

type DashboardModule = { DashboardPage: ComponentType }
export async function loadDashboardRoute(load: () => Promise<DashboardModule> = () => import('@/pages/DashboardPage')) {
  try {
    const { DashboardPage } = await load()
    return { Component: DashboardPage }
  } catch {
    // A cached or offline chunk failure must still render a usable route.
    return { Component: PageLoadError }
  }
}
