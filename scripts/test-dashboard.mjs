import assert from 'node:assert/strict'
import { before, after, afterEach, test } from 'node:test'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'

let server, createStore, Provider, routes, dashboard, dates, Charts, Stats, Picker, projectForm, taskForm, board
const routers = []
const NOW = new Date()
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ selectDashboardContent: dashboard } = await server.ssrLoadModule('/src/features/dashboard/dashboardSelectors.ts'))
  ;({ DistributionCharts: Charts } = await server.ssrLoadModule('/src/features/dashboard/DistributionCharts.tsx'))
  ;({ DashboardStats: Stats } = await server.ssrLoadModule('/src/features/dashboard/DashboardStats.tsx'))
  ;({ ProjectPickerDialog: Picker } = await server.ssrLoadModule('/src/features/dashboard/DashboardQuickActions.tsx'))
  dates = await server.ssrLoadModule('/src/lib/dates.ts')
  projectForm = await server.ssrLoadModule('/src/features/projects/projectForm.ts')
  taskForm = await server.ssrLoadModule('/src/features/tasks/taskForm.ts')
  board = await server.ssrLoadModule('/src/features/tasks/boardDnd.ts')
})
afterEach(() => { routers.splice(0).forEach((router) => router.dispose()) })
after(async () => { await server?.close() })

function fixture() {
  let sequence = 0
  const values = new Map()
  const storage = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) }
  const options = { storage, now: () => new Date(NOW), initialTheme: 'light', createId: () => `dashboard-${++sequence}` }
  const store = createStore(options)
  return { store, options, data: () => store.getState().data, content: (today = dates.localDate(NOW)) => dashboard(store.getState().data, today) }
}
const ok = (result) => { assert.equal(result.ok, true, result.error ?? result.message); return result.value ?? result.id }
async function renderDashboard(f) {
  const view = createStore(f.options)
  const router = createMemoryRouter(routes, { initialEntries: ['/dashboard'] })
  routers.push(router)
  if (!router.state.initialized) await new Promise((resolve) => {
    const stop = router.subscribe((state) => { if (state.initialized) { stop(); resolve() } })
  })
  return renderToStaticMarkup(createElement(Provider, { store: view }, createElement(RouterProvider, { router })))
}

test('statistics and both distributions count every task in active projects once', () => {
  const f = fixture()
  const content = f.content()
  assert.deepEqual(content.stats, { activeProjects: 2, totalTasks: 7, openTasks: 5, completedTasks: 2, overdueTasks: 1 })
  assert.deepEqual(content.statusDistribution.map((row) => row.value), [3, 2, 2])
  assert.deepEqual(content.priorityDistribution.map((row) => row.value), [2, 2, 3])
  for (const rows of [content.statusDistribution, content.priorityDistribution]) {
    assert.equal(rows.reduce((sum, row) => sum + row.value, 0), 7)
    assert.ok(rows.every((row) => Number.isFinite(row.percentage)))
  }
  ok(f.store.getState().updateSettings({ currentUserId: 'user-alex' }))
  assert.deepEqual(f.content().stats, content.stats, 'Dashboard is workspace-wide rather than My Tasks')
})

test('live statistic cards show the actual counts rather than placeholder dashes', () => {
  const stats = fixture().content().stats
  const html = renderToStaticMarkup(createElement(Stats, { stats }))
  for (const [label, value] of [['Active projects', 2], ['Open tasks', 5], ['Completed tasks', 2], ['Overdue tasks', 1]]) assert.match(html, new RegExp(`${label}</h2><p[^>]*>${value}</p>`))
  assert.doesNotMatch(html, /Awaiting project data|Not available yet/)
})

test('distribution panels render accessible count/share tables with theme colors', () => {
  const model = fixture().content()
  const html = renderToStaticMarkup(createElement(Charts, { status: model.statusDistribution, priority: model.priorityDistribution, total: model.stats.totalTasks }))
  assert.equal((html.match(/<table\b/g) ?? []).length, 2)
  assert.match(html, /Tasks by status/)
  assert.match(html, /Tasks by priority/)
  assert.match(html, /43%/)
  assert.match(html, /var\(--chart-in_progress\)/)
  assert.match(html, /var\(--chart-high\)/)
})

test('dashboard renders progress, upcoming deadlines, recent activity, and working navigation', async () => {
  const html = await renderDashboard(fixture())
  for (const label of ['Project progress', 'Upcoming deadlines', 'Recent activity', 'New project', 'New task', 'Browse projects']) assert.ok(html.includes(label), label)
  assert.match(html, /value="33" max="100"/)
  assert.match(html, /value="25" max="100"/)
  assert.match(html, /href="\/tasks\/task-portfolio"/)
  assert.match(html, /href="\/projects\/project-placement"/)
  assert.match(html, /Today/)
  assert.match(html, /Created Placement preparation/)
})

test('a Kanban completion updates dashboard totals, distributions, progress, and history', async () => {
  const f = fixture()
  let updates = 0
  const stop = f.store.subscribe(() => updates++)
  const result = board.applyBoardDrop(f.store.getState(), 'project-placement', { taskId: 'task-resume', projectId: 'project-placement', sourceStatus: 'todo' }, board.columnId('done'))
  assert.equal(result.kind, 'moved')
  stop()
  assert.equal(updates, 1)
  const model = f.content()
  assert.equal(model.stats.completedTasks, 3)
  assert.equal(model.stats.openTasks, 4)
  assert.equal(model.stats.overdueTasks, 0)
  assert.deepEqual(model.statusDistribution.map((row) => row.value), [2, 2, 3])
  assert.equal(model.projects.find((row) => row.project.id === 'project-placement').stats.progress, 67)
  const html = await renderDashboard(f)
  assert.match(html, /value="67" max="100"/)
  assert.match(html, /status: Done/)
})

test('archiving/restoring changes active metrics while retaining recent archive activity', async () => {
  const f = fixture()
  ok(f.store.getState().archiveProject('project-placement'))
  assert.equal(f.content().stats.activeProjects, 1)
  assert.equal(f.content().stats.totalTasks, 4)
  assert.equal(f.content().stats.overdueTasks, 0)
  assert.equal(f.content().projects.length, 1)
  assert.ok(f.content().deadlines.every((task) => task.projectId !== 'project-placement'))
  assert.match(await renderDashboard(f), /Archived the project/)
  ok(f.store.getState().restoreProject('project-placement'))
  assert.equal(f.content().stats.totalTasks, 7)
})

test('priority changes and task deletion are reflected without stale distribution counters', () => {
  const f = fixture()
  ok(f.store.getState().updateTask('task-resume', { priority: 'low' }))
  assert.deepEqual(f.content().priorityDistribution.map((row) => row.value), [3, 2, 2])
  ok(f.store.getState().deleteTask('task-application'))
  assert.equal(f.content().stats.completedTasks, 1)
  assert.equal(f.content().stats.totalTasks, 6)
})

test('an all-completed active workspace has no open, overdue, or upcoming work', () => {
  const f = fixture()
  for (const task of Object.values(f.data().tasks)) if (f.data().projects[task.projectId].archivedAt === null) ok(f.store.getState().changeTaskStatus(task.id, 'done'))
  const model = f.content()
  assert.equal(model.stats.openTasks, 0)
  assert.equal(model.stats.overdueTasks, 0)
  assert.equal(model.stats.completedTasks, 7)
  assert.deepEqual(model.statusDistribution.map((row) => row.value), [0, 0, 7])
  assert.equal(model.deadlines.length, 0)
  assert.ok(model.projects.every((row) => row.stats.progress === 100))
})

test('deadline window includes today and day seven, excludes day eight, done, overdue, and undated work', () => {
  const f = fixture()
  const today = dates.localDate(NOW)
  const seven = ok(f.store.getState().createTask({ projectId: 'project-placement', title: 'Day seven', dueDate: dates.addDays(today, 7) }))
  const eight = ok(f.store.getState().createTask({ projectId: 'project-placement', title: 'Day eight', dueDate: dates.addDays(today, 8) }))
  const ids = f.content().deadlines.map((task) => task.id)
  assert.ok(ids.includes('task-portfolio'))
  assert.ok(ids.includes(seven))
  for (const excluded of [eight, 'task-resume', 'task-application', 'task-notes', 'task-old']) assert.ok(!ids.includes(excluded), excluded)
  assert.equal(f.content(dates.addDays(today, 1)).stats.overdueTasks, 2)
})

test('bounded deadline, activity, and progress panels retain truthful totals', () => {
  const f = fixture()
  for (let i = 0; i < 7; i++) {
    ok(f.store.getState().createProject({ name: `Additional ${i}` }))
    ok(f.store.getState().createTask({ projectId: 'project-placement', title: `Due ${i}`, dueDate: dates.localDate(NOW) }))
  }
  const model = f.content()
  assert.equal(model.projects.length, 4)
  assert.equal(model.deadlines.length, 5)
  assert.equal(model.recentActivity.length, 6)
  assert.equal(model.stats.activeProjects, 9)
  assert.equal(model.stats.totalTasks, 14)
})

test('empty and archived-only workspaces render zeros, no-data charts, and disabled task creation', async () => {
  const f = fixture()
  for (const project of Object.values(f.data().projects)) if (project.archivedAt === null) ok(f.store.getState().archiveProject(project.id))
  const model = f.content()
  assert.equal(model.stats.totalTasks, 0)
  assert.ok(model.statusDistribution.every((row) => row.value === 0 && row.percentage === 0))
  const html = await renderDashboard(f)
  assert.match(html, /No tasks in active projects yet/)
  assert.match(html, /No active projects/)
  assert.match(html, /disabled=""[^>]*>New task/)
  assert.doesNotMatch(html, /NaN|Infinity/)
  for (const id of Object.keys(f.data().projects)) ok(f.store.getState().deleteProject(id))
  assert.match(await renderDashboard(f), /No activity yet/)
})

test('project chooser lists active projects only and does not write on render', () => {
  const f = fixture()
  let calls = 0
  const projects = Object.values(f.data().projects)
  const html = renderToStaticMarkup(createElement(Picker, { projects, onClose: () => calls++, onChoose: () => calls++ }))
  assert.match(html, /Placement preparation/)
  assert.doesNotMatch(html, /Campus workshop/)
  assert.equal(calls, 0)
  const empty = renderToStaticMarkup(createElement(Picker, { projects: [], onClose: () => {}, onChoose: () => {} }))
  assert.match(empty, /disabled=""[^>]*>Continue/)
})

test('quick-action form helpers persist new projects and tasks used by the dashboard', async () => {
  const f = fixture()
  const id = ok(projectForm.submitProjectDraft(f.store.getState(), { name: 'Dashboard project', description: '', color: 'indigo', targetDate: '' }))
  ok(taskForm.submitTaskDraft(f.store.getState(), { title: 'Dashboard task', description: '', status: 'done', priority: 'high', assigneeId: 'user-you', dueDate: '' }, id))
  assert.equal(f.content().stats.activeProjects, 3)
  assert.equal(f.content().stats.completedTasks, 3)
  assert.equal(f.content().projects.find((row) => row.project.id === id).stats.progress, 100)
  const html = await renderDashboard(f)
  assert.match(html, /Dashboard project/)
  assert.match(html, /Created task: Dashboard task/)
})

test('activity context links resolve to real tasks and surviving projects', async () => {
  const f = fixture()
  ok(f.store.getState().changeTaskStatus('task-resume', 'done'))
  const html = await renderDashboard(f)
  assert.match(html, /href="\/tasks\/task-resume"/)
  assert.match(html, /status: Done/)
  ok(f.store.getState().deleteTask('task-resume'))
  assert.doesNotMatch(await renderDashboard(f), /href="\/tasks\/task-resume"/)
  assert.match(await renderDashboard(f), /Deleted task: Review resume/)
})
