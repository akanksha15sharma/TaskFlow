import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { createServer } from 'vite'

let server, createStore, dnd, selectors
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  dnd = await server.ssrLoadModule('/src/features/tasks/boardDnd.ts')
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
})
after(async () => { await server?.close() })

function setup(raw = null) {
  let id = 0
  const values = new Map(raw === null ? [] : [['taskflow.workspace', raw]])
  const storage = { writes: 0, fail: false, getItem: (key) => values.get(key) ?? null, setItem(key, value) { if (this.fail) throw new Error('Quota'); this.writes++; values.set(key, value) } }
  const options = { storage, now: () => new Date('2026-11-28T12:00:00.000Z'), initialTheme: 'light', createId: () => `drag-${++id}` }
  const store = createStore(options)
  const drag = { taskId: 'task-resume', projectId: 'project-placement', sourceStatus: 'todo' }
  const drop = (target, snapshot = drag, project = 'project-placement') => dnd.applyBoardDrop(store.getState(), project, snapshot, target)
  return { store, storage, values, options, drag, drop }
}

test('dropping in another column changes status and all derived progress/history in one update', () => {
  const f = setup()
  let notifications = 0
  const stop = f.store.subscribe(() => notifications++)
  const beforeWrites = f.storage.writes
  const result = f.drop(dnd.columnId('done'))
  stop()
  assert.equal(result.kind, 'moved')
  assert.equal(f.store.getState().data.tasks['task-resume'].status, 'done')
  assert.equal(selectors.selectProjectStats(f.store.getState().data, 'project-placement').progress, 67)
  assert.equal(notifications, 1)
  assert.equal(f.storage.writes, beforeWrites + 1)
  const activities = selectors.selectActivities(f.store.getState().data, { taskId: 'task-resume' })
  assert.equal(activities.length, 1)
  assert.match(activities[0].message, /status: Done/)
})

test('a move persists and restores through a fresh real store', () => {
  const f = setup()
  assert.equal(f.drop(dnd.columnId('in_progress')).kind, 'moved')
  const restored = createStore(f.options)
  assert.equal(restored.getState().data.tasks['task-resume'].status, 'in_progress')
})

test('same-column drops do not write, emit a notification, or add audit noise', () => {
  const f = setup()
  const before = JSON.stringify(f.store.getState().data)
  const writes = f.storage.writes
  let notifications = 0
  const stop = f.store.subscribe(() => notifications++)
  assert.equal(f.drop(dnd.columnId('todo')).kind, 'ignored')
  stop()
  assert.equal(JSON.stringify(f.store.getState().data), before)
  assert.equal(f.storage.writes, writes)
  assert.equal(notifications, 0)
})

test('outside and invalid-target drops leave the workspace untouched', () => {
  const f = setup()
  const before = JSON.stringify(f.store.getState().data)
  for (const target of [null, undefined, 'done', 'other-board', 42, '__proto__']) assert.equal(f.drop(target).kind, 'ignored')
  assert.equal(JSON.stringify(f.store.getState().data), before)
})

test('archiving during a drag blocks the drop at commit time', () => {
  const f = setup()
  f.store.getState().archiveProject('project-placement')
  const writes = f.storage.writes
  assert.equal(f.drop(dnd.columnId('done')).kind, 'rejected')
  assert.equal(f.store.getState().data.tasks['task-resume'].status, 'todo')
  assert.equal(f.storage.writes, writes)
})

test('deleted tasks and projects are rejected safely', () => {
  for (const action of ['deleteTask', 'deleteProject']) {
    const f = setup()
    f.store.getState()[action](action === 'deleteTask' ? 'task-resume' : 'project-placement')
    assert.equal(f.drop(dnd.columnId('done')).kind, 'rejected')
  }
})

test('another status update during the drag is never overwritten', () => {
  const f = setup()
  f.store.getState().changeTaskStatus('task-resume', 'in_progress')
  const writes = f.storage.writes
  assert.equal(f.drop(dnd.columnId('done')).kind, 'rejected')
  assert.equal(f.store.getState().data.tasks['task-resume'].status, 'in_progress')
  assert.equal(f.storage.writes, writes)
})

test('cross-project drag metadata and current project mismatches are rejected', () => {
  const f = setup()
  assert.equal(f.drop(dnd.columnId('done'), { ...f.drag, projectId: 'project-interviews' }).kind, 'rejected')
  assert.equal(f.drop(dnd.columnId('done'), f.drag, 'project-interviews').kind, 'rejected')
})

test('a full status cycle preserves the existing status-select workflow', () => {
  const f = setup()
  f.drop(dnd.columnId('done'))
  assert.equal(f.store.getState().changeTaskStatus('task-resume', 'todo').ok, true)
  assert.equal(f.drop(dnd.columnId('in_progress')).kind, 'moved')
  assert.equal(selectors.selectActivities(f.store.getState().data, { taskId: 'task-resume' }).length, 3)
})

test('failed writes keep the accepted move in memory and show unsaved status', () => {
  const f = setup()
  f.storage.fail = true
  assert.equal(f.drop(dnd.columnId('done')).kind, 'moved')
  assert.equal(f.store.getState().persistence.status, 'unsaved')
  assert.equal(f.store.getState().data.tasks['task-resume'].status, 'done')
})

test('corrupt saved data remains protected during session-only movement', () => {
  const f = setup('corrupt save')
  assert.equal(f.drop(dnd.columnId('done')).kind, 'moved')
  assert.equal(f.values.get('taskflow.workspace'), 'corrupt save')
  assert.equal(f.storage.writes, 0)
})

const rects = { todo: { left: 0, top: 0, width: 280, height: 500 }, in_progress: { left: 300, top: 0, width: 280, height: 500 }, done: { left: 600, top: 0, width: 280, height: 500 } }
const collision = { left: 10, top: 80, width: 260, height: 300 }
test('keyboard Right aligns to the adjacent column center, including empty columns', () => {
  assert.deepEqual(dnd.adjacentColumnCoordinates('ArrowRight', 'todo', { x: 0, y: 0 }, collision, rects), { x: 300, y: 20 })
})
test('keyboard Left works without wrapping at board boundaries', () => {
  assert.deepEqual(dnd.adjacentColumnCoordinates('ArrowLeft', 'in_progress', { x: 300, y: 20 }, { ...collision, left: 310, top: 100 }, rects), { x: 0, y: 20 })
  assert.equal(dnd.adjacentColumnCoordinates('ArrowLeft', 'todo', { x: 0, y: 0 }, collision, rects), undefined)
  assert.equal(dnd.adjacentColumnCoordinates('ArrowRight', 'done', { x: 0, y: 0 }, collision, rects), undefined)
})
test('irrelevant keys and unmeasured targets do not produce a keyboard move', () => {
  assert.equal(dnd.adjacentColumnCoordinates('ArrowDown', 'todo', { x: 0, y: 0 }, collision, rects), undefined)
  assert.equal(dnd.adjacentColumnCoordinates('ArrowRight', 'todo', { x: 0, y: 0 }, collision, {}), undefined)
})
