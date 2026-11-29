import assert from 'node:assert/strict'
import { before, after, afterEach, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'

let server, createStore, Provider, routes, forms, selectors, FormDialog, DeleteDialog
const routers = []
const NOW = new Date()

before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ ProjectFormDialog: FormDialog } = await server.ssrLoadModule('/src/features/projects/ProjectFormDialog.tsx'))
  ;({ ProjectDeleteDialog: DeleteDialog } = await server.ssrLoadModule('/src/features/projects/ProjectActions.tsx'))
  forms = await server.ssrLoadModule('/src/features/projects/projectForm.ts')
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
})
afterEach(() => { for (const router of routers.splice(0)) router.dispose() })
after(async () => { await server?.close() })

function fixture(raw = null) {
  let sequence = 0
  const values = new Map(raw === null ? [] : [['taskflow.workspace', raw]])
  const storage = { writes: 0, fail: false,
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) { if (this.fail) throw new Error('Quota'); this.writes++; values.set(key, value) },
  }
  const options = { storage, now: () => new Date(NOW), initialTheme: 'light', createId: () => `project-test-${++sequence}` }
  return { store: createStore(options), storage, values, options }
}

const ok = (result) => { assert.equal(result.ok, true, result.error ?? result.message); return result.id ?? result.value }
const draft = (name = 'Portfolio polish') => ({ name, description: 'Review the project presentation.', color: 'blue', targetDate: '' })

async function renderPage(path, f) {
  // A fresh instance reads the same saved workspace so SSR's initial snapshot
  // represents the latest action result. React effects are not run by this test.
  const viewStore = createStore(f.options)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  routers.push(router)
  if (!router.state.initialized) await new Promise((resolve) => {
    const stop = router.subscribe((state) => { if (state.initialized) { stop(); resolve() } })
  })
  return renderToStaticMarkup(createElement(Provider, { store: viewStore }, createElement(RouterProvider, { router })))
}

function renderComponent(component, props, f) {
  return renderToStaticMarkup(createElement(Provider, { store: f.store }, createElement(component, props)))
}

test('Projects renders real active cards, progress, search, and creation controls', async () => {
  const html = await renderPage('/projects', fixture())
  assert.match(html, /Search projects/)
  assert.match(html, /New project/)
  assert.match(html, /Interview practice/)
  assert.match(html, /Placement preparation/)
  assert.doesNotMatch(html, /Campus workshop/)
  assert.match(html, /1 of 3 tasks complete/)
  assert.match(html, /value="33" max="100"/)
  assert.match(html, /aria-label="Open Placement preparation"/)
})

test('search is trimmed and case-insensitive, combines with archive scope, and survives a fresh render', async () => {
  const f = fixture()
  const path = '/projects?status=archived&q=%20CAMPUS%20'
  const html = await renderPage(path, f)
  assert.match(html, /Campus workshop/)
  assert.doesNotMatch(html, /Placement preparation/)
  assert.match(html, /<option value="archived" selected="">/)
  assert.match(html, /Clear search/)
  assert.match(await renderPage(path, f), /Campus workshop/)
  const active = await renderPage('/projects?q=INTERVIEW', f)
  assert.match(active, /Interview practice/)
  assert.doesNotMatch(active, /Placement preparation/)
})

test('no-results and empty-workspace states provide useful actions', async () => {
  const f = fixture()
  assert.match(await renderPage('/projects?q=not-present', f), /No matching projects/)
  ok(f.store.getState().archiveProject('project-placement'))
  ok(f.store.getState().archiveProject('project-interviews'))
  const archiveOnly = await renderPage('/projects', f)
  assert.match(archiveOnly, /No active projects/)
  assert.match(archiveOnly, /View archived projects/)
  assert.doesNotMatch(archiveOnly, /Create your first project/)
  for (const id of Object.keys(f.store.getState().data.projects)) ok(f.store.getState().deleteProject(id))
  const empty = await renderPage('/projects', f)
  assert.match(empty, /No active projects/)
  assert.match(empty, /Create your first project/)
  assert.match(await renderPage('/projects?status=archived', f), /No archived projects/)
})

test('invalid form submissions return field errors without changing memory or disk', () => {
  const f = fixture()
  const before = JSON.stringify(f.store.getState().data)
  const writes = f.storage.writes
  const invalid = { name: '  ', description: 'x'.repeat(2001), color: 'neon', targetDate: '2026-02-30' }
  const result = forms.submitProjectDraft(f.store.getState(), invalid)
  assert.equal(result.ok, false)
  assert.deepEqual(Object.keys(result.errors).sort(), ['color', 'description', 'name', 'targetDate'])
  assert.equal(forms.validateProjectDraft(draft('x'.repeat(81))).name, 'Use 80 characters or fewer.')
  assert.equal(JSON.stringify(f.store.getState().data), before)
  assert.equal(f.storage.writes, writes)
})

test('creation through the shared form helper produces a persistent project and real overview', async () => {
  const f = fixture()
  const id = ok(forms.submitProjectDraft(f.store.getState(), { ...draft('  Portfolio polish  '), targetDate: '2027-01-15' }))
  const html = await renderPage(`/projects/${id}`, f)
  assert.match(html, /Portfolio polish/)
  assert.match(html, /Review the project presentation/)
  assert.match(html, /No tasks yet/)
  assert.match(html, /value="0" max="100"/)
  assert.match(html, /Created the project/)
  assert.match(html, /Edit project/)
  assert.match(await renderPage('/projects?q=Portfolio', f), /Portfolio polish/)
})

test('editing reuses the project ID and updates cards, overview, target date, and activity', async () => {
  const f = fixture()
  const id = 'project-placement'
  const before = f.store.getState().data.projects[id]
  const initial = forms.projectDraft(before)
  assert.equal(initial.name, 'Placement preparation')
  ok(forms.submitProjectDraft(f.store.getState(), { ...initial, name: 'Application sprint', description: '', targetDate: '', color: 'rose' }, id))
  const project = f.store.getState().data.projects[id]
  assert.equal(project.id, before.id)
  assert.equal(project.createdAt, before.createdAt)
  assert.equal(project.targetDate, null)
  const html = await renderPage(`/projects/${id}`, f)
  assert.match(html, /Application sprint/)
  assert.match(html, /No description yet/)
  assert.match(html, /No target date/)
  assert.match(html, /Updated project details/)
  assert.match(await renderPage('/projects?q=application', f), /Application sprint/)
})

test('archive and restore update both list scopes and overview editing availability', async () => {
  const f = fixture()
  ok(f.store.getState().archiveProject('project-placement'))
  assert.doesNotMatch(await renderPage('/projects', f), /Placement preparation/)
  const archived = await renderPage('/projects?status=archived&q=placement', f)
  assert.match(archived, /Placement preparation/)
  assert.match(archived, />Restore<\/button>/)
  assert.doesNotMatch(archived, />Edit<\/button>/)
  const overview = await renderPage('/projects/project-placement', f)
  assert.match(overview, /Archived project/)
  assert.doesNotMatch(overview, />Edit project<\/button>/)
  const result = forms.submitProjectDraft(f.store.getState(), draft('Blocked edit'), 'project-placement')
  assert.equal(result.ok, false)
  assert.match(result.message, /Restore/)
  ok(f.store.getState().restoreProject('project-placement'))
  assert.match(await renderPage('/projects/project-placement', f), />Edit project<\/button>/)
  assert.match(await renderPage('/projects', f), /Placement preparation/)
})

test('deletion confirmation describes task count, marks Cancel for initial focus, and renders errors', () => {
  const f = fixture()
  const project = f.store.getState().data.projects['project-placement']
  const before = f.storage.writes
  let called = 0
  const html = renderComponent(DeleteDialog, { project, total: 3, error: 'Example failure', onClose: () => called++, onConfirm: () => called++ }, f)
  assert.match(html, /its 3 tasks/)
  assert.match(html, /cannot be undone/)
  assert.match(html, /autofocus=""[^>]*>Cancel/)
  assert.match(html, /role="alert"/)
  assert.match(html, /Delete project/)
  assert.equal(called, 0)
  assert.equal(f.storage.writes, before)
})

test('deleting a project removes cards and dependent data and makes old URLs recoverable', async () => {
  const f = fixture()
  ok(f.store.getState().updateTask('task-resume', { title: 'Reviewed resume' }))
  ok(f.store.getState().deleteProject('project-placement'))
  const state = f.store.getState()
  assert.ok(Object.values(state.data.tasks).every((task) => task.projectId !== 'project-placement'))
  assert.ok(Object.values(state.data.activities).every((activity) => activity.projectId !== 'project-placement'))
  assert.doesNotMatch(await renderPage('/projects', f), /Placement preparation/)
  assert.match(await renderPage('/projects/project-placement', f), /Project not found/)
  assert.match(await renderPage('/projects/project-placement/tasks', f), /Project not found/)
  assert.match(await renderPage('/projects/project-interviews', f), /Interview practice/)
})

test('progress derives from task changes and stays consistent between cards and overview', async () => {
  const f = fixture()
  let progress
  const stop = f.store.subscribe((state) => { progress = selectors.selectProjectStats(state.data, 'project-placement').progress })
  ok(f.store.getState().changeTaskStatus('task-resume', 'done'))
  assert.equal(progress, 67)
  for (const path of ['/projects', '/projects/project-placement']) {
    const html = await renderPage(path, f)
    assert.match(html, /value="67" max="100"/)
    assert.match(html, /2 of 3 tasks complete/)
  }
  ok(f.store.getState().changeTaskStatus('task-portfolio', 'done'))
  assert.equal(progress, 100)
  assert.match(await renderPage('/projects/project-placement', f), /value="100" max="100"/)
  stop()
})

test('overview renders real deadlines, statuses, activity, and task links', async () => {
  const f = fixture()
  const html = await renderPage('/projects/project-placement', f)
  assert.match(html, /Rehearse portfolio walkthrough/)
  assert.match(html, /href="\/tasks\/task-portfolio"/)
  assert.match(html, /Today/)
  assert.match(html, /In Progress/)
  assert.match(html, /Project activity/)
  assert.match(html, /You: Created Placement preparation/)
  assert.match(html, /View tasks/)
})

test('form markup is labeled, prefilled for edits, and never saves on rendering', () => {
  const f = fixture()
  const project = f.store.getState().data.projects['project-placement']
  const writes = f.storage.writes
  let saved = 0
  const html = renderComponent(FormDialog, { project, onClose: () => {}, onSaved: () => saved++ }, f)
  assert.match(html, /Edit project/)
  assert.match(html, /value="Placement preparation"/)
  assert.match(html, /name="description"/)
  assert.match(html, /type="date"/)
  assert.match(html, /Save changes/)
  assert.match(html, /aria-labelledby=/)
  assert.match(html, /aria-describedby=/)
  assert.equal(saved, 0)
  assert.equal(f.storage.writes, writes)
})

test('stale edit submissions report missing records without creating a replacement', () => {
  const f = fixture()
  const oldDraft = forms.projectDraft(f.store.getState().data.projects['project-placement'])
  ok(f.store.getState().deleteProject('project-placement'))
  const result = forms.submitProjectDraft(f.store.getState(), oldDraft, 'project-placement')
  assert.equal(result.ok, false)
  assert.match(result.message, /not found/)
  assert.equal(f.store.getState().data.projects['project-placement'], undefined)
})

test('storage failures retain edits and corrupt saves remain protected during project creation', () => {
  const f = fixture()
  f.storage.fail = true
  const id = ok(forms.submitProjectDraft(f.store.getState(), draft('Session project')))
  assert.ok(f.store.getState().data.projects[id])
  assert.equal(f.store.getState().persistence.status, 'unsaved')
  const invalid = fixture('invalid saved payload')
  ok(forms.submitProjectDraft(invalid.store.getState(), draft('Temporary project')))
  assert.equal(invalid.values.get('taskflow.workspace'), 'invalid saved payload')
})

test('names and descriptions render as escaped text rather than HTML', async () => {
  const f = fixture()
  const id = ok(forms.submitProjectDraft(f.store.getState(), { ...draft('<script>alert(1)</script>'), description: '<img src=x onerror=alert(1)>' }))
  const html = await renderPage(`/projects/${id}`, f)
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /&lt;img/)
  assert.doesNotMatch(html, /<script>|<img /)
})
