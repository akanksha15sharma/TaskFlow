import { loadFixtureStore } from './fixtures/store.mjs'
import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'

let server, factory, Provider, routes, backup, view, Confirmation, download
const now = () => new Date('2026-11-28T08:00:00.000Z')
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  factory = await loadFixtureStore(server)
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ WorkspaceConfirmation: Confirmation } = await server.ssrLoadModule('/src/features/settings/WorkspaceConfirmation.tsx'))
  ;({ downloadWorkspaceBackup: download } = await server.ssrLoadModule('/src/services/workspaceDownload.ts'))
  backup = await server.ssrLoadModule('/src/services/storage.ts')
  view = await server.ssrLoadModule('/src/features/tasks/taskFilters.ts')
})
after(async () => { await server?.close() })
function fixture(raw) {
  const values = new Map(raw === undefined ? [] : [['taskflow.workspace', raw]])
  const storage = { fail: false, writes: 0, getItem: key => values.get(key) ?? null, setItem(key, value) { if (this.fail) throw Error('Quota'); this.writes++; values.set(key, value) } }
  const options = { storage, now, initialTheme: 'light' }
  return { store: factory(options), storage, values, options }
}
const ok = result => assert.equal(result.ok, true, result.error)
async function render(f, path = '/settings') {
  const store = factory(f.options)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  if (!router.state.initialized) await new Promise(resolve => { const stop = router.subscribe(s => { if (s.initialized) { stop(); resolve() } }) })
  try { return renderToStaticMarkup(createElement(Provider, { store }, createElement(RouterProvider, { router }))) }
  finally { router.dispose() }
}

test('settings route renders labeled profile, preference, theme and data controls', async () => {
  const html = await render(fixture())
  for (const text of ['Display name', 'Avatar color', 'Workspace preferences', 'Workspace name', 'Default project task view', 'Appearance', 'Export JSON', 'Clear workspace', 'Import JSON backup']) assert.ok(html.includes(text), text)
  assert.match(html, /id="profile-name"[^>]*value="You"/)
  assert.match(html, /accept=".json,application\/json"/)
  assert.doesNotMatch(html, /will be available|added in a later phase/)
})
test('profile updates normalize names and initials, preserve assignments and persist', async () => {
  const f = fixture(), state = f.store.getState()
  const tasks = structuredClone(state.data.tasks)
  ok(state.updateUser('user-you', { name: '  Asha Rao  ', avatarColor: 'emerald' }))
  const data = factory(f.options).getState().data
  assert.equal(data.users['user-you'].name, 'Asha Rao')
  assert.equal(data.users['user-you'].initials, 'AR')
  assert.equal(data.users['user-you'].avatarColor, 'emerald')
  assert.deepEqual(data.tasks, tasks)
  assert.match(await render(f), /value="Asha Rao"/)
})
test('invalid profile and preferences never mutate state or storage', () => {
  const f = fixture(), state = f.store.getState(), before = state.data, writes = f.storage.writes
  for (const patch of [{ name: ' ' }, { name: 'x'.repeat(81) }, { avatarColor: 'invalid' }]) assert.equal(state.updateUser('user-you', patch).ok, false)
  for (const patch of [{ workspaceName: '' }, { workspaceName: 'x'.repeat(81) }, { defaultTaskView: 'grid' }, { theme: 'system' }, { currentUserId: 'missing' }]) assert.equal(state.updateSettings(patch).ok, false)
  assert.equal(f.store.getState().data, before)
  assert.equal(f.storage.writes, writes)
})
test('workspace preferences persist and navbar reflects workspace name', async () => {
  const f = fixture()
  ok(f.store.getState().updateSettings({ workspaceName: '  Placement hub  ', defaultTaskView: 'board' }))
  assert.equal(factory(f.options).getState().data.settings.workspaceName, 'Placement hub')
  assert.equal(factory(f.options).getState().data.settings.defaultTaskView, 'board')
  assert.match(await render(f), /Placement hub/)
})
test('theme action shares saved state with navbar control and imported theme', async () => {
  const f = fixture()
  ok(f.store.getState().setTheme('dark'))
  assert.equal(factory(f.options).getState().data.settings.theme, 'dark')
  const html = await render(f)
  assert.match(html, /value="dark" selected/)
  ok(f.store.getState().setTheme('light'))
  assert.equal(factory(f.options).getState().data.settings.theme, 'light')
})
test('default view resolves explicit URLs ahead of preferences including invalid fallback', () => {
  for (const [query, preference, expected] of [['', 'board', 'board'], ['view=list', 'board', 'list'], ['view=board', 'list', 'board'], ['view=invalid', 'board', 'board'], ['', 'list', 'list']]) assert.equal(view.resolveTaskView(new URLSearchParams(query), preference), expected)
})
test('actual project page and toolbar agree on default board and explicit list', async () => {
  const f = fixture()
  ok(f.store.getState().updateSettings({ defaultTaskView: 'board' }))
  const board = await render(f, '/projects/project-placement/tasks')
  assert.match(board, /aria-label="Task board; scroll horizontally to view all columns"/)
  assert.match(board, /aria-pressed="true"[^>]*>Board/)
  const list = await render(f, '/projects/project-placement/tasks?view=list')
  assert.match(list, /aria-label="Project task list"/)
  assert.match(list, /aria-pressed="true"[^>]*>List/)
  assert.match(await render(f, '/my-tasks'), /aria-label="My task list"/)
})
test('old version-one data receives additive defaults without losing records', () => {
  const f = fixture(), data = structuredClone(f.store.getState().data)
  delete data.settings.workspaceName; delete data.settings.defaultTaskView
  const old = JSON.stringify({ schemaVersion: 1, data })
  const restored = fixture(old).store.getState()
  assert.equal(restored.persistence.status, 'saved')
  assert.equal(restored.data.settings.workspaceName, 'My workspace')
  assert.equal(restored.data.settings.defaultTaskView, 'list')
  assert.deepEqual(restored.data.tasks, data.tasks)
})
test('export is complete versioned JSON and round-trips without writes', () => {
  const f = fixture(), data = f.store.getState().data, writes = f.storage.writes
  const raw = backup.serializeWorkspace(data)
  assert.equal(JSON.parse(raw).schemaVersion, 1)
  assert.deepEqual(backup.parseWorkspaceBackup(raw), data)
  assert.equal(f.storage.writes, writes)
})
test('invalid JSON, format, versions, sizes, enums and references fail validation', () => {
  const f = fixture(), envelope = { schemaVersion: 1, data: f.store.getState().data }
  for (const raw of ['{', 'null', '[]', JSON.stringify(envelope.data), JSON.stringify({ ...envelope, schemaVersion: 2 }), ' '.repeat(backup.MAX_BACKUP_BYTES + 1)]) assert.throws(() => backup.parseWorkspaceBackup(raw))
  for (const mutate of [d => { d.tasks['task-resume'].projectId = 'missing' }, d => { d.settings.defaultTaskView = 'grid' }, d => { d.settings.currentUserId = 'missing' }, d => { d.users['user-you'].initials = 'WRONG' }]) {
    const data = structuredClone(envelope.data); mutate(data)
    assert.throws(() => backup.parseWorkspaceBackup(JSON.stringify({ schemaVersion: 1, data })))
  }
})
test('validated import replaces whole workspace including preferences and survives reload', () => {
  const f = fixture(), source = fixture()
  ok(source.store.getState().updateUser('user-you', { name: 'Imported User' }))
  ok(source.store.getState().updateSettings({ theme: 'dark', defaultTaskView: 'board', workspaceName: 'Imported workspace' }))
  ok(source.store.getState().deleteProject('project-interviews'))
  const candidate = backup.parseWorkspaceBackup(backup.serializeWorkspace(source.store.getState().data))
  ok(f.store.getState().replaceWorkspace(candidate))
  assert.deepEqual(factory(f.options).getState().data, candidate)
  assert.equal(f.store.getState().data.projects['project-interviews'], undefined)
})
test('store independently rejects invalid replacement atomically', () => {
  const f = fixture(), before = f.store.getState().data, saved = f.values.get('taskflow.workspace')
  assert.equal(f.store.getState().replaceWorkspace({}).ok, false)
  assert.equal(f.store.getState().data, before)
  assert.equal(f.values.get('taskflow.workspace'), saved)
})
test('confirmation rendering and candidate validation do not mutate workspace', () => {
  const f = fixture(), before = f.store.getState().data, writes = f.storage.writes
  const candidate = backup.parseWorkspaceBackup(backup.serializeWorkspace(before))
  for (const workspace of [null, candidate]) {
    const html = renderToStaticMarkup(createElement(Confirmation, { workspace, onClose() {}, onConfirm() {} }))
    assert.match(html, /Cancel/); assert.match(html, /cannot be undone/)
    assert.match(html, workspace ? /Replace workspace/ : /Clear workspace/)
  }
  assert.equal(f.store.getState().data, before); assert.equal(f.storage.writes, writes)
})
test('clear removes work and other profiles while preserving personal preferences', () => {
  const f = fixture()
  ok(f.store.getState().deleteProject('project-placement'))
  ok(f.store.getState().updateSettings({ workspaceName: 'Changed', defaultTaskView: 'board', theme: 'dark' }))
  f.store.getState().clearWorkspace()
  const data = f.store.getState().data
  assert.deepEqual(data.projects, {})
  assert.deepEqual(data.tasks, {})
  assert.deepEqual(data.activities, {})
  assert.deepEqual(Object.keys(data.users), ['user-you'])
  assert.equal(data.settings.workspaceName, 'Changed')
  assert.equal(data.settings.theme, 'dark')
  assert.equal(data.settings.defaultTaskView, 'board')
  assert.deepEqual(factory(f.options).getState().data, data)
})
test('import and reset surface storage failures while retaining session workspace', () => {
  const f = fixture(), candidate = structuredClone(f.store.getState().data)
  candidate.settings.workspaceName = 'Session import'
  f.storage.fail = true
  ok(f.store.getState().replaceWorkspace(candidate))
  assert.equal(f.store.getState().data.settings.workspaceName, 'Session import')
  assert.equal(f.store.getState().persistence.status, 'unsaved')
  f.store.getState().clearWorkspace()
  assert.equal(f.store.getState().persistence.status, 'unsaved')
  f.storage.fail = false
  assert.equal(f.store.getState().retrySave(), true)
})
test('invalid saved data is preserved until explicit replacement or reset', () => {
  const f = fixture('bad-json')
  ok(f.store.getState().updateSettings({ workspaceName: 'Temporary' }))
  assert.equal(f.values.get('taskflow.workspace'), 'bad-json')
  assert.equal(f.store.getState().persistence.status, 'invalid')
  const candidate = fixture().store.getState().data
  ok(f.store.getState().replaceWorkspace(candidate))
  assert.equal(f.store.getState().persistence.status, 'saved')
  assert.deepEqual(factory(f.options).getState().data, candidate)
})

test('download creates a JSON backup filename and releases its object URL', async () => {
  const original = { document: globalThis.document, create: URL.createObjectURL, revoke: URL.revokeObjectURL, timeout: globalThis.setTimeout }
  let blob, released, clicked = false, scheduled
  const anchor = { click() { clicked = true } }
  try {
    globalThis.document = { createElement(tag) { assert.equal(tag, 'a'); return anchor } }
    URL.createObjectURL = value => { blob = value; return 'blob:test' }
    URL.revokeObjectURL = url => { released = url }
    globalThis.setTimeout = callback => { scheduled = callback }
    const f = fixture()
    download(f.store.getState().data)
    assert.equal(clicked, true)
    assert.equal(anchor.download, 'taskflow-backup.json')
    assert.equal(anchor.href, 'blob:test')
    assert.equal(blob.type, 'application/json')
    assert.deepEqual(backup.parseWorkspaceBackup(await blob.text()), f.store.getState().data)
    scheduled()
    assert.equal(released, 'blob:test')
  } finally {
    if (original.document === undefined) delete globalThis.document
    else globalThis.document = original.document
    URL.createObjectURL = original.create; URL.revokeObjectURL = original.revoke
    globalThis.setTimeout = original.timeout
  }
})
