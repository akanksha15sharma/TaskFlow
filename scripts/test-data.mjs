import { loadFixtureStore } from './fixtures/store.mjs'
import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { createServer } from 'vite'

let server
let createStore
let demo
let parse
let selectors
let dates
let key
const NOW = new Date('2026-11-28T12:00:00.000Z')

before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  createStore = await loadFixtureStore(server)
  ;({ createFixtureWorkspace: demo } = await server.ssrLoadModule('/scripts/fixtures/workspace.ts'))
  ;({ parseWorkspace: parse } = await server.ssrLoadModule('/src/lib/validation.ts'))
  ;({ WORKSPACE_STORAGE_KEY: key } = await server.ssrLoadModule('/src/services/storage.ts'))
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
  dates = await server.ssrLoadModule('/src/lib/dates.ts')
})
after(async () => { await server?.close() })

function memoryStorage(raw = null) {
  const entries = new Map(raw === null ? [] : [['taskflow.workspace', raw]])
  return {
    entries, writes: 0, failReads: false, failWrites: false,
    getItem(name) { if (this.failReads) throw new Error('Read blocked'); return entries.get(name) ?? null },
    setItem(name, value) { if (this.failWrites) throw new Error('Quota exceeded'); this.writes++; entries.set(name, value) },
  }
}

function setup(storage = memoryStorage()) {
  let sequence = 0
  const store = createStore({ storage, now: () => new Date(NOW), initialTheme: 'light', createId: () => `new-${++sequence}` })
  return { store, storage, state: () => store.getState(), data: () => store.getState().data }
}

function success(result) {
  assert.equal(result.ok, true, result.error)
  return result.value
}

const snapshot = (value) => JSON.stringify(value)
const saved = (storage) => JSON.parse(storage.entries.get(key))

test('demo records are realistic, independent, and internally valid', () => {
  const data = parse(demo(NOW))
  assert.equal(Object.keys(data.users).length, 3)
  assert.equal(Object.keys(data.projects).length, 3)
  assert.equal(Object.keys(data.tasks).length, 9)
  const second = demo(NOW)
  data.tasks['task-resume'].title = 'Changed'
  assert.equal(second.tasks['task-resume'].title, 'Review resume with a peer')
})

test('explicit regression fixture persists only the versioned domain data', () => {
  const { state, storage, data } = setup()
  assert.equal(state().persistence.status, 'saved')
  assert.equal(storage.writes, 1)
  const envelope = saved(storage)
  assert.deepEqual(Object.keys(envelope).sort(), ['data', 'schemaVersion'])
  assert.equal(envelope.schemaVersion, 1)
  assert.deepEqual(envelope.data, data())
  assert.equal(envelope.data.createTask, undefined)
  assert.equal(envelope.data.persistence, undefined)
})

test('existing valid data loads without rewriting or reseeding', () => {
  const { state, storage } = setup()
  const id = success(state().createProject({ name: 'Saved workspace' }))
  const writes = storage.writes
  const second = setup(storage)
  assert.equal(second.data().projects[id].name, 'Saved workspace')
  assert.equal(storage.writes, writes)
})

test('project creation and edits trim text, preserve stable IDs, and record activity', () => {
  const { state, data } = setup()
  const id = success(state().createProject({ name: '  Portfolio  ', targetDate: '2027-01-15' }))
  assert.equal(data().projects[id].name, 'Portfolio')
  assert.equal(data().projects[id].color, 'indigo')
  success(state().updateProject(id, { name: 'Updated', description: 'Details', color: 'rose' }))
  assert.equal(data().projects[id].id, id)
  assert.equal(data().projects[id].description, 'Details')
  assert.equal(selectors.selectActivities(data(), { projectId: id }).length, 2)
  assert.equal(selectors.selectProjectStats(data(), id).progress, 0)
})

test('task creation, assignment, status changes, and nullable edits work together', () => {
  const { state, data } = setup()
  const id = success(state().createTask({ projectId: 'project-placement', title: '  Practice demo  ', dueDate: '2026-12-01' }))
  assert.equal(data().tasks[id].title, 'Practice demo')
  assert.equal(data().tasks[id].priority, 'medium')
  success(state().assignTask(id, 'user-alex'))
  success(state().changeTaskStatus(id, 'done'))
  success(state().updateTask(id, { dueDate: null, description: 'Reviewed' }))
  assert.equal(data().tasks[id].assigneeId, 'user-alex')
  assert.equal(data().tasks[id].status, 'done')
  assert.equal(data().tasks[id].dueDate, null)
  assert.equal(selectors.selectActivities(data(), { taskId: id }).length, 4)
  assert.equal(data().projects['project-placement'].updatedAt, NOW.toISOString())
})

test('invalid commands leave both memory and saved data unchanged', () => {
  const { state, storage, data } = setup()
  const invalid = [
    () => state().createProject({ name: ' ' }),
    () => state().createProject({ name: 'x'.repeat(81) }),
    () => state().createProject({ name: 'Bad date', targetDate: '2026-02-30' }),
    () => state().createTask({ projectId: 'missing', title: 'Task' }),
    () => state().createTask({ projectId: 'project-placement', title: 'x'.repeat(121) }),
    () => state().updateTask('task-resume', { assigneeId: 'missing' }),
    () => state().updateTask('task-resume', { status: 'blocked' }),
    () => state().updateTask('task-resume', { priority: 'urgent' }),
    () => state().updateTask('task-resume', { dueDate: '2026-13-01' }),
    () => state().updateTask('missing', { title: 'No' }),
    () => state().updateSettings({ currentUserId: 'missing' }),
    () => state().setTheme('neon'),
    () => state().deleteProject('constructor'),
  ]
  for (const command of invalid) {
    const before = snapshot(data())
    const disk = storage.entries.get(key)
    const writes = storage.writes
    const result = command()
    assert.equal(result.ok, false)
    assert.ok(result.error.length)
    assert.equal(snapshot(data()), before)
    assert.equal(storage.entries.get(key), disk)
    assert.equal(storage.writes, writes)
  }
})

test('only editable fields are accepted; callers cannot change IDs or move tasks', () => {
  const { state, data } = setup()
  success(state().updateTask('task-resume', { title: 'Renamed', id: 'new-id', projectId: 'project-interviews', createdAt: 'bad' }))
  assert.equal(data().tasks['task-resume'].id, 'task-resume')
  assert.equal(data().tasks['task-resume'].projectId, 'project-placement')
  success(state().updateProject('project-placement', { name: 'Renamed', archivedAt: NOW.toISOString() }))
  assert.equal(data().projects['project-placement'].archivedAt, null)
})

test('archiving removes work from active selectors and prevents edits until restoration', () => {
  const { state, data } = setup()
  success(state().archiveProject('project-placement'))
  assert.equal(selectors.selectDashboard(data()).activeProjects, 1)
  assert.equal(selectors.selectMyTasks(data()).length, 1)
  for (const action of [
    () => state().createTask({ projectId: 'project-placement', title: 'No' }),
    () => state().updateProject('project-placement', { name: 'No' }),
    () => state().changeTaskStatus('task-resume', 'done'),
    () => state().assignTask('task-resume', 'user-alex'),
    () => state().deleteTask('task-resume'),
  ]) assert.equal(action().ok, false)
  success(state().restoreProject('project-placement'))
  success(state().changeTaskStatus('task-resume', 'done'))
  assert.equal(selectors.selectDashboard(data()).activeProjects, 2)
  assert.equal(state().restoreProject('project-placement').ok, false)
})

test('deleting a task removes its history and appends a project-level deletion entry atomically', () => {
  const { store, state, data } = setup()
  success(state().updateTask('task-resume', { title: 'Reviewed resume' }))
  let notifications = 0
  const unsubscribe = store.subscribe(() => { notifications++; parse(data()) })
  success(state().deleteTask('task-resume'))
  unsubscribe()
  assert.equal(notifications, 1)
  assert.equal(data().tasks['task-resume'], undefined)
  assert.equal(selectors.selectActivities(data(), { taskId: 'task-resume' }).length, 0)
  assert.ok(selectors.selectActivities(data(), { projectId: 'project-placement' }).some((a) => a.type === 'task_deleted' && a.taskId === null && a.message.includes('Reviewed resume')))
})

test('deleting a project cascades to all of its tasks and activities in one update', () => {
  const { store, state, data } = setup()
  let updates = 0
  const unsubscribe = store.subscribe(() => { updates++; parse(data()) })
  success(state().deleteProject('project-placement'))
  unsubscribe()
  assert.equal(updates, 1)
  assert.equal(data().projects['project-placement'], undefined)
  assert.ok(Object.values(data().tasks).every((t) => t.projectId !== 'project-placement'))
  assert.ok(Object.values(data().activities).every((a) => a.projectId !== 'project-placement'))
  assert.ok(data().projects['project-interviews'])
  success(state().deleteProject('project-archive'))
})

test('user CRUD maintains initials and protects current or referenced users', () => {
  const { state, data } = setup()
  const id = success(state().createUser({ name: '  Jordan Lee  ', avatarColor: 'blue' }))
  assert.equal(data().users[id].initials, 'JL')
  success(state().updateUser(id, { name: 'Jordan Kim' }))
  assert.equal(data().users[id].initials, 'JK')
  success(state().assignTask('task-resume', id))
  assert.equal(state().deleteUser(id).ok, false)
  success(state().assignTask('task-resume', null))
  success(state().deleteUser(id))
  assert.equal(state().deleteUser('user-you').ok, false)
  const actor = success(state().createUser({ name: 'New Actor' }))
  success(state().updateSettings({ currentUserId: actor }))
  success(state().createProject({ name: 'Actor history' }))
  success(state().updateSettings({ currentUserId: 'user-you' }))
  assert.equal(state().deleteUser(actor).ok, false)
})

test('dashboard, progress, and My Tasks are computed from current active data', () => {
  const { state, data } = setup()
  const today = dates.localDate(NOW)
  assert.deepEqual(selectors.selectDashboard(data(), today), { activeProjects: 2, totalTasks: 7, openTasks: 5, completedTasks: 2, overdueTasks: 1 })
  assert.equal(selectors.selectProjectStats(data(), 'project-placement').progress, 33)
  assert.equal(selectors.selectMyTasks(data()).length, 4)
  success(state().changeTaskStatus('task-resume', 'done'))
  assert.equal(selectors.selectDashboard(data(), today).overdueTasks, 0)
  assert.equal(selectors.selectProjectStats(data(), 'project-placement').progress, 67)
})

test('task filters combine, support unassigned work, and never mutate source records', () => {
  const { data } = setup()
  const before = snapshot(data())
  const result = selectors.selectTasks(data(), { projectId: 'project-interviews', assigneeId: 'user-you', status: 'todo', priority: 'high', query: ' ARRAY ' })
  assert.deepEqual(result.map((t) => t.id), ['task-arrays'])
  assert.deepEqual(selectors.selectTasks(data(), { assigneeId: null }).map((t) => t.id), ['task-notes'])
  assert.equal(selectors.selectTasks(data(), { projects: 'archived' }).length, 2)
  assert.equal(selectors.selectTasks(data(), { projects: 'all' }).length, 9)
  assert.equal(selectors.selectTasks(data(), { query: 'no match' }).length, 0)
  assert.equal(snapshot(data()), before)
})

test('undated tasks sort last in either direction, with deterministic ties', () => {
  const { data } = setup()
  for (const direction of ['asc', 'desc']) {
    assert.equal(selectors.selectTasks(data(), { direction }).at(-1).id, 'task-notes')
  }
  assert.equal(selectors.selectTasks(data())[0].id, 'task-sql')
  assert.equal(selectors.selectTasks(data(), { sort: 'createdAt' })[0].id, 'task-application')
})

test('calendar rules distinguish overdue, due today, completed, undated, and upcoming boundaries', () => {
  const { data } = setup()
  const today = dates.localDate(NOW)
  assert.equal(selectors.isOverdue(data().tasks['task-portfolio'], today), false)
  assert.equal(selectors.isOverdue(data().tasks['task-application'], today), false)
  assert.equal(selectors.isOverdue(data().tasks['task-notes'], today), false)
  assert.equal(selectors.isOverdue(data().tasks['task-resume'], today), true)
  assert.deepEqual(selectors.selectUpcomingTasks(data(), today).map((t) => t.id), ['task-portfolio', 'task-arrays', 'task-mock'])
  assert.deepEqual(selectors.selectUpcomingTasks(data(), today, 0).map((t) => t.id), ['task-portfolio'])
  assert.equal(selectors.isOverdue(data().tasks['task-portfolio'], dates.addDays(today, 1)), true)
  assert.equal(dates.localDate(new Date(2026, 10, 28, 0, 30)), '2026-11-28')
  assert.equal(dates.addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(dates.isCalendarDate('2026-02-29'), false)
})

test('activities filter by project and task, sort newest first, and respect limits', () => {
  const { state, data } = setup()
  success(state().updateTask('task-resume', { title: 'Updated' }))
  assert.equal(selectors.selectActivities(data())[0].taskId, 'task-resume')
  assert.equal(selectors.selectActivities(data(), { taskId: 'task-resume' }).length, 1)
  assert.equal(selectors.selectActivities(data(), { limit: 0 }).length, 0)
  assert.equal(selectors.selectActivities(data(), { limit: 1 }).length, 1)
})

test('upcoming deadlines include day seven and exclude day eight', () => {
  const { state, data } = setup()
  const today = dates.localDate(NOW)
  const included = success(state().createTask({ projectId: 'project-placement', title: 'Day seven', dueDate: dates.addDays(today, 7) }))
  const excluded = success(state().createTask({ projectId: 'project-placement', title: 'Day eight', dueDate: dates.addDays(today, 8) }))
  const upcoming = selectors.selectUpcomingTasks(data(), today).map((task) => task.id)
  assert.ok(upcoming.includes(included))
  assert.ok(!upcoming.includes(excluded))
})

test('successful mutations leave previous snapshots unchanged', () => {
  const { state, data } = setup()
  const previous = data()
  const before = snapshot(previous)
  success(state().changeTaskStatus('task-resume', 'done'))
  assert.equal(previous.tasks['task-resume'].status, 'todo')
  assert.equal(data().tasks['task-resume'].status, 'done')
  assert.equal(snapshot(previous), before)
  assert.notEqual(previous, data())
})

test('theme and current user share the persisted settings record', () => {
  const { state, storage } = setup()
  success(state().setTheme('dark'))
  success(state().updateSettings({ currentUserId: 'user-alex' }))
  const second = setup(storage)
  assert.equal(second.data().settings.theme, 'dark')
  assert.equal(selectors.selectCurrentUser(second.data()).name, 'Alex Morgan')
  assert.equal(selectors.selectMyTasks(second.data()).length, 1)
})

test('malformed JSON, null, arrays, and unknown schema versions are preserved without writes', () => {
  for (const raw of ['{broken', 'null', '[]', '{}', JSON.stringify({ schemaVersion: 99, data: demo(NOW) })]) {
    const { state, storage } = setup(memoryStorage(raw))
    assert.equal(state().persistence.status, 'invalid')
    success(state().createProject({ name: 'Session only' }))
    assert.equal(storage.entries.get(key), raw)
    assert.equal(storage.writes, 0)
    assert.equal(state().retrySave(), false)
  }
})

test('invalid stored fields, dates, collection keys, and relationships are rejected', () => {
  const changes = [
    (d) => { delete d.users },
    (d) => { d.settings.currentUserId = 'missing' },
    (d) => { d.settings.theme = 'neon' },
    (d) => { d.tasks['task-resume'].projectId = 'missing' },
    (d) => { d.tasks['task-resume'].assigneeId = 'missing' },
    (d) => { d.tasks['task-resume'].status = 'blocked' },
    (d) => { d.tasks['task-resume'].dueDate = '2026-02-30' },
    (d) => { d.projects['project-placement'].updatedAt = 'yesterday' },
    (d) => { d.projects['project-placement'].id = 'different' },
    (d) => { d.users['user-you'].initials = 'WRONG' },
    (d) => { d.activities['activity-demo-0'].actorId = 'missing' },
    (d) => { d.activities['activity-demo-0'].taskId = 'task-arrays' },
  ]
  for (const change of changes) {
    const data = demo(NOW)
    change(data)
    const raw = JSON.stringify({ schemaVersion: 1, data })
    const { state, storage } = setup(memoryStorage(raw))
    assert.equal(state().persistence.status, 'invalid')
    assert.equal(storage.entries.get(key), raw)
    assert.equal(storage.writes, 0)
  }
})

test('read failures never overwrite saved data, even after edits or a save retry', () => {
  const storage = memoryStorage('unread data')
  storage.failReads = true
  const { state } = setup(storage)
  assert.equal(state().persistence.status, 'unavailable')
  success(state().createProject({ name: 'Session work' }))
  assert.equal(state().retrySave(), false)
  assert.equal(storage.writes, 0)
  assert.equal(storage.entries.get(key), 'unread data')
})

test('write failures keep session changes and a retry saves the latest state', () => {
  const { state, data, storage } = setup()
  const disk = storage.entries.get(key)
  storage.failWrites = true
  const id = success(state().createProject({ name: 'Unsaved work' }))
  assert.equal(state().persistence.status, 'unsaved')
  assert.ok(data().projects[id])
  assert.equal(storage.entries.get(key), disk)
  storage.failWrites = false
  assert.equal(state().retrySave(), true)
  assert.equal(state().persistence.status, 'saved')
  assert.ok(saved(storage).data.projects[id])
})

test('temporary mode preserves old data; explicit reset replaces it and enables persistence', () => {
  const { state, data, storage } = setup(memoryStorage('corrupt workspace'))
  state().continueWithoutSaving()
  const id = success(state().createProject({ name: 'Temporary' }))
  assert.equal(state().persistence.status, 'temporary')
  assert.equal(storage.entries.get(key), 'corrupt workspace')
  state().clearWorkspace()
  assert.equal(state().persistence.status, 'saved')
  assert.equal(data().projects[id], undefined)
  assert.equal(Object.keys(saved(storage).data.projects).length, 0)
  success(state().createProject({ name: 'After recovery' }))
  assert.equal(storage.writes, 2)
})

test('explicit reload restores disk data and handles invalid or inaccessible storage safely', () => {
  const { state, storage } = setup()
  state().continueWithoutSaving()
  const id = success(state().createProject({ name: 'Discard on reload' }))
  state().reloadWorkspace()
  assert.equal(state().data.projects[id], undefined)
  assert.equal(state().persistence.status, 'saved')
  storage.entries.set(key, 'broken')
  state().reloadWorkspace()
  assert.equal(state().persistence.status, 'invalid')
  storage.failReads = true
  state().reloadWorkspace()
  assert.equal(state().persistence.status, 'unavailable')
})

test('known data cannot overwrite actions and unknown fields are not hydrated', () => {
  const data = demo(NOW)
  data.createTask = 'malicious saved action'
  data.settings.unknown = 'ignore me'
  const { state } = setup(memoryStorage(JSON.stringify({ schemaVersion: 1, data })))
  assert.equal(typeof state().createTask, 'function')
  assert.equal(state().data.createTask, undefined)
  assert.equal(state().data.settings.unknown, undefined)
  assert.equal(selectors.selectProjectById(state().data, '__proto__'), undefined)
})

test('generated ID collisions cannot overwrite an existing record', () => {
  const store = createStore({ storage: memoryStorage(), now: () => NOW, createId: () => 'project-placement' })
  const before = snapshot(store.getState().data)
  assert.equal(store.getState().createProject({ name: 'Collision' }).ok, false)
  assert.equal(snapshot(store.getState().data), before)
})
