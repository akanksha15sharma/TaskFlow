import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server, factory, prepare, storageModule, form, selectors, drop, Provider, Import
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: factory } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ prepareWorkspaceImport: prepare } = await server.ssrLoadModule('/src/services/workspaceImport.ts'))
  ;({ WorkspaceImport: Import } = await server.ssrLoadModule('/src/features/settings/WorkspaceImport.tsx'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  storageModule = await server.ssrLoadModule('/src/services/storage.ts')
  form = await server.ssrLoadModule('/src/features/tasks/taskForm.ts')
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
  drop = await server.ssrLoadModule('/src/features/tasks/boardDnd.ts')
})
after(async () => { await server?.close() })
const ok = result => { assert.equal(result.ok, true, result.error); return result.value }
function fixture() {
  const values = new Map()
  let id = 0
  const storage = { writes: 0, getItem: key => values.get(key) ?? null, setItem(key, value) { this.writes++; values.set(key, value) } }
  const options = { storage, now: () => new Date('2026-12-01T08:00:00.000Z'), initialTheme: 'light', createId: () => `review-${++id}` }
  const store = factory(options)
  ok(store.getState().completeOnboarding({ name: 'Placement Candidate', workspaceName: 'My placement plans', avatarColor: 'indigo' }))
  return { store, storage, options }
}
const fileFor = data => { const raw = storageModule.serializeWorkspace(data); return { size: new Blob([raw]).size, text: async () => raw } }
function delayedFile(data) {
  const raw = storageModule.serializeWorkspace(data)
  let finish
  const text = new Promise(resolve => { finish = () => resolve(raw) })
  return { file: { size: new Blob([raw]).size, text: () => text }, finish }
}

test('preparing a backup does not mutate or save; replacement remains a separate confirmed action', async () => {
  const f = fixture(), source = fixture()
  ok(source.store.getState().createProject({ name: 'Imported project' }))
  const before = f.store.getState().data, writes = f.storage.writes
  const candidate = await prepare(fileFor(source.store.getState().data), () => f.store.getState().data)
  assert.equal(f.store.getState().data, before)
  assert.equal(f.storage.writes, writes)
  assert.equal(Object.keys(candidate.projects).length, 1)
  ok(f.store.getState().replaceWorkspace(candidate))
  assert.deepEqual(factory(f.options).getState().data, candidate)
})
test('oversized files are rejected before their contents are read', async () => {
  const f = fixture()
  let reads = 0
  await assert.rejects(prepare({ size: storageModule.MAX_BACKUP_BYTES + 1, text: async () => { reads++; return '{}' } }, () => f.store.getState().data), /5 MB/)
  assert.equal(reads, 0)
})
test('malformed JSON, versions and references cannot become pending import candidates', async () => {
  const f = fixture(), data = f.store.getState().data, before = f.storage.writes
  const invalidUser = structuredClone(data); invalidUser.settings.currentUserId = 'missing'
  for (const raw of ['{', JSON.stringify({ schemaVersion: 2, data }), JSON.stringify({ schemaVersion: 1, data: invalidUser })]) {
    await assert.rejects(prepare({ size: raw.length, text: async () => raw }, () => f.store.getState().data))
  }
  assert.equal(f.store.getState().data, data); assert.equal(f.storage.writes, before)
})
test('unreadable files leave all current workspace records unchanged', async () => {
  const f = fixture(), before = f.store.getState().data
  await assert.rejects(prepare({ size: 1, text: async () => { throw Error('File access failed') } }, () => f.store.getState().data), /File access failed/)
  assert.equal(f.store.getState().data, before)
})
test('a profile change during file reading rejects the stale candidate and keeps the latest profile', async () => {
  const f = fixture(), pending = delayedFile(f.store.getState().data)
  const reading = prepare(pending.file, () => f.store.getState().data)
  ok(f.store.getState().updateUser('user-local', { name: 'Updated Candidate' }))
  pending.finish()
  await assert.rejects(reading, /workspace changed/)
  assert.equal(factory(f.options).getState().data.users['user-local'].name, 'Updated Candidate')
})
test('clearing while a file read is in flight cannot reintroduce the previous projects', async () => {
  const f = fixture()
  ok(f.store.getState().createProject({ name: 'Work to clear' }))
  const pending = delayedFile(f.store.getState().data)
  const reading = prepare(pending.file, () => f.store.getState().data)
  f.store.getState().clearWorkspace(); pending.finish()
  await assert.rejects(reading, /workspace changed/)
  assert.deepEqual(factory(f.options).getState().data.projects, {})
})
test('a replacement during file reading is preserved and a fresh selection can still succeed', async () => {
  const f = fixture(), pending = delayedFile(f.store.getState().data)
  const reading = prepare(pending.file, () => f.store.getState().data)
  const replacement = structuredClone(f.store.getState().data); replacement.settings.workspaceName = 'Newly restored workspace'
  ok(f.store.getState().replaceWorkspace(replacement)); pending.finish()
  await assert.rejects(reading, /workspace changed/)
  assert.equal(f.store.getState().data.settings.workspaceName, 'Newly restored workspace')
  const retry = await prepare(fileFor(f.store.getState().data), () => f.store.getState().data)
  assert.deepEqual(retry, f.store.getState().data)
})
test('the shared import input honors an external destructive-confirmation lock', () => {
  const f = fixture()
  const html = renderToStaticMarkup(createElement(Provider, { store: f.store }, createElement(Import, { disabled: true, onFeedback() {} })))
  assert.match(html, /id="workspace-import"[^>]*disabled=""/)
})
test('the personal placement workflow stays connected through Kanban, archive, backup and clear', async () => {
  const f = fixture(), state = () => f.store.getState()
  const projectId = ok(state().createProject({ name: 'Placement preparation' }))
  const draft = { ...form.taskDraft(undefined, 'todo', state().data.settings.currentUserId), title: 'Rehearse portfolio walkthrough', priority: 'high', dueDate: '2026-12-02' }
  const result = form.submitTaskDraft(state(), draft, projectId)
  assert.equal(result.ok, true)
  const taskId = result.id
  assert.equal(selectors.selectMyTasks(state().data).length, 1)
  assert.equal(drop.applyBoardDrop(state(), projectId, { taskId, projectId, sourceStatus: 'todo' }, drop.columnId('done')).kind, 'moved')
  assert.equal(selectors.selectProjectStats(state().data, projectId).progress, 100)
  assert.equal(selectors.selectDashboard(state().data, '2026-12-01').completedTasks, 1)
  assert.ok(selectors.selectActivities(state().data, { taskId }).some(activity => activity.message === 'Updated status: Done.'))
  ok(state().archiveProject(projectId))
  assert.equal(selectors.selectMyTasks(state().data).length, 0)
  assert.equal(state().changeTaskStatus(taskId, 'todo').ok, false)
  ok(state().restoreProject(projectId))
  const backup = await prepare(fileFor(state().data), () => state().data)
  state().clearWorkspace()
  assert.equal(selectors.selectDashboard(state().data).totalTasks, 0)
  ok(state().replaceWorkspace(backup))
  assert.deepEqual(factory(f.options).getState().data, backup)
  ok(state().deleteTask(taskId))
  assert.equal(selectors.selectProjectStats(state().data, projectId).progress, 0)
  ok(state().deleteProject(projectId))
  assert.deepEqual(factory(f.options).getState().data.projects, {})
})
