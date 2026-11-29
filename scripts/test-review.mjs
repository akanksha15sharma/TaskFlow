import { loadFixtureStore } from './fixtures/store.mjs'
import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'

let server, factory, Provider, routes, selectors, storageModule, feedback, Panels, loadDashboardRoute
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  factory = await loadFixtureStore(server)
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
  storageModule = await server.ssrLoadModule('/src/services/storage.ts')
  ;({ loadDashboardRoute } = await server.ssrLoadModule('/src/app/loadDashboard.ts'))
  feedback = await server.ssrLoadModule('/src/components/shared/RouteFeedback.tsx')
  Panels = await server.ssrLoadModule('/src/features/dashboard/DashboardPanels.tsx')
})
after(async () => { await server?.close() })
function fixture() {
  const values = new Map()
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  const options = { storage, now: () => new Date('2026-11-28T08:00:00.000Z'), initialTheme: 'light' }
  return { store: factory(options), options, values, storage }
}
async function open(path, f = fixture(), extra = []) {
  const router = createMemoryRouter([{ ...routes[0], children: [...routes[0].children, ...extra] }], { initialEntries: [path] })
  if (!router.state.initialized) await new Promise(resolve => { const stop = router.subscribe(s => { if (s.initialized) { stop(); resolve() } }) })
  const store = factory(f.options)
  return { router, render: () => renderToStaticMarkup(createElement(Provider, { store }, createElement(RouterProvider, { router }))) }
}
const errorElement = () => createElement(feedback.RouteErrorPage)

test('loader failures retain navigation and expose recovery without internal error details', async () => {
  const page = await open('/review-failure', fixture(), [{ path: 'review-failure', loader() { throw Error('PRIVATE STACK DETAIL') }, errorElement: errorElement() }])
  try {
    const html = page.render()
    assert.match(html, /This page could not be opened/)
    assert.match(html, /Main navigation/)
    assert.match(html, /Browse Projects/)
    assert.match(html, /Reload application/)
    assert.doesNotMatch(html, /PRIVATE STACK DETAIL|Unexpected Application Error/)
    await page.router.navigate('/projects')
    assert.match(page.render(), /Search projects/)
    assert.doesNotMatch(page.render(), /This page could not be opened/)
  } finally { page.router.dispose() }
})
test('failed lazy imports use the same recoverable boundary', async () => {
  const page = await open('/review-chunk', fixture(), [{ path: 'review-chunk', lazy: () => loadDashboardRoute(async () => { throw Error('Failed to fetch module SECRET') }), errorElement: errorElement() }])
  try { assert.match(page.render(), /This page could not be opened/); assert.doesNotMatch(page.render(), /SECRET/) }
  finally { page.router.dispose() }
})
test('404 responses display missing-page recovery and no raw response body', async () => {
  const page = await open('/review-404', fixture(), [{ path: 'review-404', loader() { throw new Response('PRIVATE', { status: 404 }) }, errorElement: errorElement() }])
  try { assert.match(page.render(), /Page not found/); assert.doesNotMatch(page.render(), /PRIVATE/) }
  finally { page.router.dispose() }
})
test('pending navigation announces loading, marks content busy, and clears after completion', async () => {
  let release
  const gate = new Promise(resolve => { release = resolve })
  const page = await open('/projects', fixture(), [{ path: 'review-slow', loader: () => gate, element: createElement('h1', null, 'Ready page') }])
  try {
    const navigation = page.router.navigate('/review-slow')
    assert.equal(page.router.state.navigation.state, 'loading')
    const pending = page.render()
    assert.match(pending, /Loading page/)
    assert.match(pending, /<main aria-busy="true"/)
    assert.match(pending, /Search projects/)
    release(null); await navigation
    const ready = page.render()
    assert.match(ready, /Ready page/)
    assert.match(ready, /<main aria-busy="false"/)
    assert.doesNotMatch(ready, /Loading page/)
  } finally { release(null); page.router.dispose() }
})
test('initial loading exposes an announced status without animation dependency', () => {
  const html = renderToStaticMarkup(createElement(feedback.RouteLoading, { initial: true }))
  assert.match(html, /role="status" aria-live="polite"/)
  assert.match(html, /Opening TaskFlow/)
})
test('all main routes have one main heading, a skip destination and unique form IDs', async () => {
  for (const path of ['/dashboard', '/projects', '/projects/project-placement', '/projects/project-placement/tasks', '/tasks/task-resume', '/my-tasks', '/settings', '/not-a-route']) {
    const page = await open(path)
    try {
      const html = page.render()
      assert.equal((html.match(/<h1\b/g) ?? []).length, 1, path)
      assert.match(html, /href="#main-content"/)
      assert.match(html, /id="main-content"/)
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
      assert.equal(new Set(ids).size, ids.length, path)
      for (const [, id] of html.matchAll(/<label[^>]*for="([^"]+)"/g)) assert.ok(ids.includes(id), `${path}: ${id}`)
    } finally { page.router.dispose() }
  }
})
test('workspace identity is consistent in navbar, sidebar and mobile drawer', async () => {
  const f = fixture()
  assert.equal(f.store.getState().updateSettings({ workspaceName: 'Interview workspace' }).ok, true)
  const page = await open('/settings', f)
  try { assert.ok((page.render().match(/Interview workspace/g) ?? []).length >= 4); assert.doesNotMatch(page.render(), /Personal workspace/) }
  finally { page.router.dispose() }
})
test('both workspace profiles restore edited identity and follow the selected current user', async () => {
  const f = fixture()
  assert.equal(f.store.getState().updateUser('user-you', { name: 'Ada Rivera', avatarColor: 'rose' }).ok, true)
  assert.equal(f.store.getState().updateSettings({ workspaceName: 'Interview workspace' }).ok, true)
  for (const [userId, name, initials, color] of [['user-you', 'Ada Rivera', 'AR', 'rose'], ['user-alex', 'Alex Morgan', 'AM', 'blue']]) {
    assert.equal(f.store.getState().updateSettings({ currentUserId: userId }).ok, true)
    const page = await open('/projects', f)
    try {
      const html = page.render()
      const profiles = html.match(/<section aria-label="Workspace profile"[\s\S]*?<\/section>/g) ?? []
      assert.equal(profiles.length, 2)
      for (const profile of profiles) {
        assert.ok(profile.includes(name))
        assert.ok(profile.includes(`>${initials}</span>`))
        assert.ok(profile.includes(`bg-${color}-100`))
        assert.ok(profile.includes('Interview workspace'))
        assert.match(profile, /href="\/settings"/)
        assert.match(profile, /aria-label="Open workspace settings"/)
      }
      assert.doesNotMatch(html, /Frontend demo|Coming soon/)
    } finally { page.router.dispose() }
  }
})
test('workspace profile escapes imported identity text and reflects workspace replacement and clearing', async () => {
  const f = fixture()
  const imported = structuredClone(f.store.getState().data)
  imported.settings.workspaceName = '<Workspace & planning>'
  imported.settings.currentUserId = 'user-sam'
  imported.users['user-sam'].name = 'Sam <Taylor>'
  imported.users['user-sam'].initials = 'S<'
  assert.equal(f.store.getState().replaceWorkspace(imported).ok, true)
  const page = await open('/projects', f)
  try {
    const profile = page.render().match(/<section aria-label="Workspace profile"[\s\S]*?<\/section>/)?.[0]
    assert.ok(profile?.includes('&lt;Workspace &amp; planning&gt;'))
    assert.ok(profile?.includes('Sam &lt;Taylor&gt;'))
    assert.doesNotMatch(profile, /<Workspace|<Taylor>/)
  } finally { page.router.dispose() }
  f.store.getState().clearWorkspace()
  const reset = await open('/projects', f)
  try {
    const profile = reset.render().match(/<section aria-label="Workspace profile"[\s\S]*?<\/section>/)?.[0]
    assert.ok(profile?.includes('Sam &lt;Taylor&gt;'))
    assert.ok(profile?.includes('&lt;Workspace &amp; planning&gt;'))
    assert.deepEqual(reset.router.state.location.pathname, '/projects')
    assert.deepEqual(f.store.getState().data.projects, {})
  } finally { reset.router.dispose() }
})
test('task rows defer dense columns and cards allow shrinking at intermediate widths', async () => {
  const page = await open('/my-tasks')
  try {
    const html = page.render()
    assert.match(html, /2xl:grid-cols-\[/)
    assert.doesNotMatch(html, / xl:grid-cols-\[minmax/)
  } finally { page.router.dispose() }
  const css = await server.transformRequest('/src/styles/globals.css')
  assert.ok(css.code.includes('overflow-wrap: anywhere'))
  assert.ok(css.code.includes('animation-iteration-count'))
})
test('empty deadline panels provide a working recovery destination', () => {
  const f = fixture()
  const router = createMemoryRouter([{ path: '/', element: createElement(Panels.DashboardDeadlines, { tasks: [], data: f.store.getState().data, today: '2026-11-28' }) }])
  try { const html = renderToStaticMarkup(createElement(RouterProvider, { router })); assert.match(html, /No upcoming deadlines/); assert.match(html, /href="\/projects"/) }
  finally { router.dispose() }
})
test('single-pass project totals match existing stats for active, archived and empty projects', () => {
  const f = fixture(), data = f.store.getState().data, before = structuredClone(data)
  const stats = selectors.selectAllProjectStats(data)
  for (const id of Object.keys(data.projects)) {
    const tasks = Object.values(data.tasks).filter(task => task.projectId === id)
    const done = tasks.filter(task => task.status === 'done').length
    assert.deepEqual(stats[id], { total: tasks.length, todo: tasks.filter(task => task.status === 'todo').length, in_progress: tasks.filter(task => task.status === 'in_progress').length, done, progress: tasks.length ? Math.round(done / tasks.length * 100) : 0 })
    assert.deepEqual(stats[id], selectors.selectProjectStats(data, id))
  }
  assert.equal(selectors.selectProjectStats(data, 'missing').total, 0)
  assert.deepEqual(data, before)
})
test('large locally saved snapshots remain reloadable even above file import size limit', () => {
  const f = fixture(), data = structuredClone(f.store.getState().data)
  const template = data.projects['project-placement']
  for (let i = 0; i < 2700; i++) data.projects[`large-${i}`] = { ...template, id: `large-${i}`, description: 'x'.repeat(2000) }
  const raw = storageModule.serializeWorkspace(data, false)
  assert.ok(new Blob([raw]).size > storageModule.MAX_BACKUP_BYTES)
  assert.throws(() => storageModule.parseWorkspaceBackup(raw), /5 MB/)
  assert.equal(storageModule.saveWorkspace(f.storage, data).status, 'saved')
  const restored = factory(f.options).getState()
  assert.equal(restored.persistence.status, 'saved')
  assert.equal(Object.keys(restored.data.projects).length, 2703)
})
test('compact persisted JSON and readable exports restore identical validated data', () => {
  const data = fixture().store.getState().data
  const compact = storageModule.serializeWorkspace(data, false), pretty = storageModule.serializeWorkspace(data)
  assert.ok(compact.length < pretty.length)
  assert.deepEqual(storageModule.parseWorkspaceSnapshot(compact), storageModule.parseWorkspaceBackup(pretty))
  assert.throws(() => storageModule.parseWorkspaceBackup('{'), /not valid JSON/)
})

test('shell-level failures retain a main landmark and recovery links', async () => {
  const router = createMemoryRouter([{ ...routes[0], loader() { throw Error('Shell failure PRIVATE') } }], { initialEntries: ['/projects'] })
  if (!router.state.initialized) await new Promise(resolve => { const stop = router.subscribe(s => { if (s.initialized) { stop(); resolve() } }) })
  try {
    const html = renderToStaticMarkup(createElement(RouterProvider, { router }))
    assert.match(html, /<main id="main-content"/)
    assert.match(html, /This page could not be opened/)
    assert.match(html, /Browse Projects/)
    assert.doesNotMatch(html, /PRIVATE/)
  } finally { router.dispose() }
})
