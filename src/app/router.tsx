import { replace, type RouteObject } from 'react-router'
import { loadDashboardRoute } from './loadDashboard'
import { RouteErrorPage, RouteLoading } from '@/components/shared/RouteFeedback'
import { AppShell } from '@/components/layout/AppShell'
import { ProjectsPage } from '@/pages/ProjectsPage'
import { ProjectLayout, ProjectOverviewPage } from '@/pages/ProjectPages'
import { ProjectTasksPage } from '@/pages/ProjectTasksPage'
import { TaskDetailsPage } from '@/pages/TaskDetailsPage'
import { MyTasksPage } from '@/pages/MyTasksPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const pages: RouteObject[] = [
  { index: true, loader: () => replace('/dashboard') },
  { path: 'dashboard', lazy: () => loadDashboardRoute() },
  { path: 'projects', element: <ProjectsPage /> },
  {
    path: 'projects/:projectId',
    element: <ProjectLayout />,
    children: [
      { index: true, element: <ProjectOverviewPage /> },
      { path: 'tasks', element: <ProjectTasksPage /> },
    ],
  },
  { path: 'tasks/:taskId', element: <TaskDetailsPage /> },
  { path: 'my-tasks', element: <MyTasksPage /> },
  { path: 'settings', element: <SettingsPage /> },
  { path: '*', element: <NotFoundPage /> },
]

export const appRoutes: RouteObject[] = [{
  element: <AppShell />,
  errorElement: <main id="main-content" className="p-6"><RouteErrorPage /></main>,
  hydrateFallbackElement: <RouteLoading initial />,
  children: pages.map((route) => ({ ...route, errorElement: <RouteErrorPage /> })),
}]
