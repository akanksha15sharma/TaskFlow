import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'

let server, factory, legacy, Provider, routes, storageModule, taskForm
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: factory } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ createFixtureWorkspace: legacy } = await server.ssrLoadModule('/scripts/fixtures/workspace.ts'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  storageModule = await server.ssrLoadModule('/src/services/storage.ts')
  taskForm = await server.ssrLoadModule('/src/features/tasks/taskForm.ts')
})
after(async () => { await server?.close() })
const setup = { name: '  Akanksha Sharma  ', workspaceName: '  Personal planning  ', avatarColor: 'emerald' }
function memory(raw) {
  const values = new Map(raw === undefined ? [] : [['taskflow.workspace', raw]])
  return { values, writes: 0, fail: false, getItem(key) { return values.get(key) ?? null }, setItem(key, value) { if (this.fail) throw Error('Quota exceeded'); this.writes++; values.set(key, value) } }
}
const create = storage => factory({ storage, initialTheme: 'light' })
const ok = result => { assert.equal(result.ok, true, result.error); return result.value }
async function render(store, path = '/dashboard') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  if (!router.state.initialized) await new Promise(resolve => { const stop = router.subscribe(s => { if (s.initialized) { stop(); resolve() } }) })
  // Zustand's SSR hook reads getInitialState; render the current snapshot for
  // these post-action checks. Mounted subscription behavior is checked in Chrome.
  const view = { ...store, getInitialState: store.getState }
  try { return renderToStaticMarkup(createElement(Provider, { store: view }, createElement(RouterProvider, { router }))) }
  finally { router.dispose() }
}

test('first visit is empty, requires setup, and does not write a fabricated profile or sample records', async () => {
  const disk = memory(), store = create(disk), state = store.getState()
  assert.equal(disk.writes, 0)
  assert.equal(disk.getItem('taskflow.workspace'), null)
  assert.equal(state.data.settings.onboardingComplete, false)
  for (const collection of ['projects', 'tasks', 'activities']) assert.deepEqual(state.data[collection], {})
  assert.equal(Object.keys(state.data.users).length, 1)
  const html = await render(store)
  assert.match(html, /Set up your workspace/)
  assert.match(html, /Restore a backup instead/)
  assert.match(html, /Your work stays in this browser/)
  assert.doesNotMatch(html, /Workspace sidebar|Alex Morgan|Sam Taylor|Placement preparation|Frontend demo/)
  assert.equal(state.createProject({ name: 'Before setup' }).ok, false)
  assert.equal(disk.writes, 0)
})
test('invalid onboarding is atomic and repeated valid setup cannot rename an existing workspace', () => {
  const disk = memory(), store = create(disk), before = store.getState().data
  for (const patch of [{ name: '' }, { name: 'x'.repeat(81) }, { workspaceName: ' ' }, { workspaceName: 'x'.repeat(81) }, { avatarColor: 'invalid' }]) {
    assert.equal(store.getState().completeOnboarding({ ...setup, ...patch }).ok, false)
    assert.equal(store.getState().data, before)
    assert.equal(disk.writes, 0)
  }
  ok(store.getState().completeOnboarding(setup))
  const current = store.getState().data, writes = disk.writes
  assert.equal(store.getState().completeOnboarding({ ...setup, name: 'Another person' }).ok, false)
  assert.equal(store.getState().data, current)
  assert.equal(disk.writes, writes)
})
test('setup saves one real profile and zero work records; reload skips setup and renders useful empty pages', async () => {
  const disk = memory(), store = create(disk)
  ok(store.getState().completeOnboarding(setup))
  const data = store.getState().data, user = data.users[data.settings.currentUserId]
  assert.equal(user.name, 'Akanksha Sharma'); assert.equal(user.initials, 'AS'); assert.equal(user.avatarColor, 'emerald')
  assert.equal(data.settings.workspaceName, 'Personal planning')
  assert.equal(data.settings.onboardingComplete, true)
  assert.equal(Object.keys(data.users).length, 1)
  assert.equal(disk.writes, 1)
  const restored = create(disk)
  assert.deepEqual(restored.getState().data, data)
  assert.equal(disk.writes, 1)
  const dashboard = await render(restored)
  assert.match(dashboard, /Your workspace is ready/)
  assert.match(dashboard, /New project/)
  assert.match(await render(restored, '/projects'), /Create your first project/)
  assert.match(await render(restored, '/my-tasks'), /Create a project first/)
  assert.doesNotMatch(await render(restored, '/settings'), /Other saved profiles|demo|placeholder|online account.*required/i)
})
test('legacy version-one workspaces skip onboarding without writes or losing custom records and references', async () => {
  const old = legacy(new Date('2026-11-28T08:00:00.000Z'))
  delete old.settings.onboardingComplete
  old.projects['project-placement'].name = 'My edited project'
  old.tasks['task-resume'].title = 'My saved task'
  const raw = JSON.stringify({ schemaVersion: 1, data: old }), disk = memory(raw), store = create(disk)
  assert.equal(store.getState().data.settings.onboardingComplete, true)
  assert.equal(disk.writes, 0); assert.equal(disk.getItem('taskflow.workspace'), raw)
  for (const collection of ['users', 'projects', 'tasks', 'activities']) assert.deepEqual(store.getState().data[collection], old[collection])
  assert.match(await render(store), /My edited project/)
  const html = await render(store, '/settings')
  assert.match(html, /Other saved profiles/)
  assert.match(html, /local records/)
  assert.match(html, /not online accounts/)
  ok(store.getState().updateUser('user-alex', { name: 'Saved collaborator' }))
  assert.equal(store.getState().data.tasks['task-mock'].assigneeId, 'user-alex')
  assert.equal(store.getState().deleteUser('user-alex').ok, false)
})
test('old backups can restore directly during onboarding, preserving all saved identities and work', async () => {
  const old = legacy(); delete old.settings.onboardingComplete
  const backup = storageModule.parseWorkspaceBackup(JSON.stringify({ schemaVersion: 1, data: old }))
  const disk = memory(), store = create(disk)
  ok(store.getState().replaceWorkspace(backup))
  assert.equal(store.getState().data.settings.onboardingComplete, true)
  assert.deepEqual(create(disk).getState().data, backup)
  assert.doesNotMatch(await render(store), /Set up your workspace/)
})
test('corrupt or unreadable data is not overwritten by onboarding; explicit recovery is required', async () => {
  for (const unreadable of [false, true]) {
    const disk = memory('{broken')
    if (unreadable) disk.getItem = () => { throw Error('Blocked') }
    const store = create(disk)
    ok(store.getState().completeOnboarding(setup))
    assert.equal(store.getState().persistence.status, unreadable ? 'unavailable' : 'invalid')
    assert.equal(disk.values.get('taskflow.workspace'), '{broken'); assert.equal(disk.writes, 0)
    assert.match(await render(store), /Workspace storage/)
    store.getState().clearWorkspace()
    assert.equal(disk.writes, 1)
    assert.equal(JSON.parse(disk.values.get('taskflow.workspace')).data.settings.workspaceName, 'Personal planning')
  }
})
test('quota failure retains setup and work in memory, reports unsaved state, and retries the latest snapshot', async () => {
  const disk = memory(), store = create(disk); disk.fail = true
  ok(store.getState().completeOnboarding(setup))
  assert.equal(store.getState().persistence.status, 'unsaved')
  const id = ok(store.getState().createProject({ name: 'Unsaved project' }))
  assert.match(await render(store), /could not be saved/)
  disk.fail = false
  assert.equal(store.getState().retrySave(), true)
  assert.equal(create(disk).getState().data.projects[id].name, 'Unsaved project')
})
test('personal task creation is assigned to the current profile without changing unassigned edits', () => {
  const disk = memory(), store = create(disk); ok(store.getState().completeOnboarding(setup))
  const data = store.getState().data, userId = data.settings.currentUserId
  const projectId = ok(store.getState().createProject({ name: 'My first project' }))
  const draft = taskForm.taskDraft(undefined, 'todo', userId)
  assert.equal(draft.assigneeId, userId)
  const result = taskForm.submitTaskDraft(store.getState(), { ...draft, title: 'My first task' }, projectId)
  assert.equal(result.ok, true)
  assert.equal(create(disk).getState().data.tasks[result.id].assigneeId, userId)
  ok(store.getState().assignTask(result.id, null))
  assert.equal(taskForm.taskDraft(store.getState().data.tasks[result.id], 'todo', userId).assigneeId, '')
})
test('clear keeps the real current profile and preferences and never restores sample data', () => {
  const disk = memory(), store = create(disk); ok(store.getState().completeOnboarding(setup))
  ok(store.getState().createProject({ name: 'Work to clear' }))
  ok(store.getState().createUser({ name: 'Imported contact' }))
  const before = store.getState().data
  store.getState().clearWorkspace()
  const after = create(disk).getState().data
  assert.deepEqual(after.settings, before.settings)
  assert.deepEqual(after.users, { [after.settings.currentUserId]: before.users[after.settings.currentUserId] })
  for (const collection of ['projects', 'tasks', 'activities']) assert.deepEqual(after[collection], {})
})
test('malformed onboarding flags are rejected and pending backups stay pending without automatic writes', () => {
  const old = legacy(); old.settings.onboardingComplete = 'yes'
  assert.throws(() => storageModule.parseWorkspaceBackup(JSON.stringify({ schemaVersion: 1, data: old })))
  const disk = memory(), pending = create(disk).getState().data
  const raw = storageModule.serializeWorkspace(pending), saved = memory(raw)
  assert.equal(create(saved).getState().data.settings.onboardingComplete, false)
  assert.equal(saved.writes, 0)
})
