import assert from 'node:assert/strict'
import { before, after, afterEach, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'

let server, createStore, Provider, routes, forms, filters, selectors, dates, FormDialog, DeleteDialog
const routers = []
const NOW = new Date()
const PROJECT = 'project-placement'
const PATH = `/projects/${PROJECT}/tasks`
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ TaskFormDialog: FormDialog } = await server.ssrLoadModule('/src/features/tasks/TaskFormDialog.tsx'))
  ;({ TaskDeleteDialog: DeleteDialog } = await server.ssrLoadModule('/src/features/tasks/TaskActions.tsx'))
  forms = await server.ssrLoadModule('/src/features/tasks/taskForm.ts')
  filters = await server.ssrLoadModule('/src/features/tasks/taskFilters.ts')
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
  dates = await server.ssrLoadModule('/src/lib/dates.ts')
})
afterEach(() => { for (const router of routers.splice(0)) router.dispose() })
after(async () => { await server?.close() })

function fixture(raw = null) {
  let sequence = 0
  const values = new Map(raw === null ? [] : [['taskflow.workspace', raw]])
  const storage = { fail: false, writes: 0, getItem: (key) => values.get(key) ?? null, setItem(key, value) { if (this.fail) throw new Error('Quota'); this.writes++; values.set(key, value) } }
  const options = { storage, now: () => new Date(NOW), initialTheme: 'light', createId: () => `task-test-${++sequence}` }
  return { store: createStore(options), storage, options, values }
}
const ok = (result) => { assert.equal(result.ok, true, result.message ?? result.error); return result.id ?? result.value }
const draft = (title = 'Practice task') => ({ title, description: 'Review the solution.', status: 'todo', priority: 'medium', assigneeId: '', dueDate: '' })
async function renderPage(path, f) {
  const store = createStore(f.options)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  routers.push(router)
  if (!router.state.initialized) await new Promise((resolve) => { const stop = router.subscribe((s) => { if (s.initialized) { stop(); resolve() } }) })
  return renderToStaticMarkup(createElement(Provider, { store }, createElement(RouterProvider, { router })))
}
const component = (type, props, f) => renderToStaticMarkup(createElement(Provider, { store: f.store }, createElement(type, props)))

test('project task list shows only its records with all task fields and actions', async () => {
  const html = await renderPage(PATH, fixture())
  assert.match(html, /New task/)
  assert.match(html, /Review resume with a peer/)
  assert.match(html, /aria-label="Status for Review resume with a peer"/)
  assert.match(html, /aria-label="Edit Review resume with a peer"/)
  assert.match(html, /aria-label="Delete Review resume with a peer"/)
  assert.match(html, /High/)
  assert.match(html, /Overdue/)
  assert.match(html, /Showing 3 of 3 project tasks/)
  assert.doesNotMatch(html, /Practice array problems/)
})

test('board retains all three columns and supports column-specific creation', async () => {
  const html = await renderPage(`${PATH}?view=board`, fixture())
  for (const name of ['To Do', 'In Progress', 'Done']) {
    assert.ok(html.includes(`${name} (1)`))
    assert.ok(html.includes(`Add task in ${name}`))
  }
  assert.match(html, /scroll horizontally/)
  assert.match(html, /aria-pressed="true">Board/)
  assert.equal(forms.taskDraft(undefined, 'done').status, 'done')
})

test('combined URL filters and board mode show matching tasks without hiding empty columns', async () => {
  const f = fixture()
  const query = '?view=board&q=%20RESUME%20&status=todo&priority=high&assignee=user-you'
  const html = await renderPage(PATH + query, f)
  assert.match(html, /Showing 1 of 3 project tasks/)
  assert.match(html, /Review resume with a peer/)
  assert.doesNotMatch(html, /Rehearse portfolio walkthrough/)
  assert.match(html, /Done \(0\)/)
  assert.match(html, /Clear filters/)
  assert.match(await renderPage(PATH + query, f), /Showing 1 of 3 project tasks/)
})

test('unassigned filter, date sorting, and invalid URL values use safe fallbacks', async () => {
  const f = fixture()
  const html = await renderPage('/projects/project-interviews/tasks?assignee=unassigned', f)
  assert.match(html, /Organize revision notes/)
  assert.match(html, /Showing 1 of 4 project tasks/)
  const read = filters.readTaskFilters(new URLSearchParams('status=no&priority=no&assignee=missing&sort=no&direction=no'), f.store.getState().data.users)
  assert.equal(read.status, undefined)
  assert.equal(read.priority, undefined)
  assert.equal(read.assigneeId, undefined)
  assert.equal(read.sort, 'dueDate')
  assert.equal(read.direction, 'asc')
  const sorted = await renderPage(`${PATH}?direction=desc`, f)
  assert.ok(sorted.indexOf('Rehearse portfolio walkthrough') < sorted.indexOf('Review resume with a peer'))
})

test('empty projects and no-match filters have appropriate recovery messages', async () => {
  const f = fixture()
  const project = ok(f.store.getState().createProject({ name: 'Empty workspace' }))
  assert.match(await renderPage(`/projects/${project}/tasks`, f), /No tasks yet/)
  const html = await renderPage(`${PATH}?q=does-not-exist&view=board`, f)
  assert.match(html, /No matching tasks/)
  assert.match(html, /Done \(0\)/)
  assert.match(html, /Clear filters/)
})

test('creation submits every field, persists the task, and opens a real details route', async () => {
  const f = fixture()
  const id = ok(forms.submitTaskDraft(f.store.getState(), { ...draft('  Demo task  '), status: 'in_progress', priority: 'high', assigneeId: 'user-alex', dueDate: dates.localDate(NOW) }, PROJECT))
  const html = await renderPage(`/tasks/${id}`, f)
  assert.match(html, /Demo task/)
  assert.match(html, /Review the solution/)
  assert.match(html, /Alex Morgan/)
  assert.match(html, /High/)
  assert.match(html, /Today/)
  assert.match(html, /Created task: Demo task/)
  assert.match(html, new RegExp(`href="${PATH}"`))
  assert.equal(f.store.getState().data.tasks[id].title, 'Demo task')
  assert.match(await renderPage(PATH, f), /Showing 4 of 4 project tasks/)
})

test('invalid drafts report all field errors without changing memory or disk', () => {
  const f = fixture()
  const before = JSON.stringify(f.store.getState().data)
  const writes = f.storage.writes
  const result = forms.submitTaskDraft(f.store.getState(), { title: ' ', description: 'x'.repeat(2001), status: 'blocked', priority: 'urgent', assigneeId: 'missing', dueDate: '2026-02-30' }, PROJECT)
  assert.equal(result.ok, false)
  assert.equal(Object.keys(result.errors).length, 6)
  assert.ok(forms.validateTaskDraft(draft('x'.repeat(121)), f.store.getState().data.users).title)
  assert.equal(JSON.stringify(f.store.getState().data), before)
  assert.equal(f.storage.writes, writes)
})

test('editing preserves identity and project, updates all fields, and clears optional values', async () => {
  const f = fixture()
  const original = f.store.getState().data.tasks['task-resume']
  ok(forms.submitTaskDraft(f.store.getState(), { ...draft('Revised task'), status: 'done', priority: 'low' }, PROJECT, original.id))
  const updated = f.store.getState().data.tasks[original.id]
  assert.equal(updated.projectId, original.projectId)
  assert.equal(updated.createdAt, original.createdAt)
  assert.equal(updated.assigneeId, null)
  assert.equal(updated.dueDate, null)
  const html = await renderPage(`/tasks/${original.id}`, f)
  for (const value of ['Revised task', 'Unassigned', 'No due date', 'Low', 'status: Done', 'due date: None']) assert.ok(html.includes(value), value)
})

test('status lifecycle updates board placement, project progress, and history on every transition', async () => {
  const f = fixture()
  const state = () => f.store.getState()
  const seen = []
  const stop = f.store.subscribe((s) => seen.push(selectors.selectProjectStats(s.data, PROJECT).progress))
  for (const [status, label, progress] of [['in_progress', 'In Progress', 33], ['done', 'Done', 67], ['todo', 'To Do', 33]]) {
    ok(state().changeTaskStatus('task-resume', status))
    assert.equal(seen.at(-1), progress)
    assert.match(await renderPage(`/projects/${PROJECT}`, f), new RegExp(`value="${progress}" max="100"`))
    const details = await renderPage('/tasks/task-resume', f)
    assert.ok(details.includes(`status: ${label}`))
    assert.match(await renderPage(`${PATH}?view=board`, f), /Review resume with a peer/)
  }
  stop()
  assert.equal(selectors.selectActivities(state().data, { taskId: 'task-resume' }).length, 3)
})

test('priority, assignee, and due-date changes have readable project and task history', async () => {
  const f = fixture()
  ok(f.store.getState().updateTask('task-resume', { priority: 'low', assigneeId: 'user-sam', dueDate: dates.addDays(dates.localDate(NOW), 2) }))
  for (const path of ['/tasks/task-resume', `/projects/${PROJECT}`]) {
    const html = await renderPage(path, f)
    assert.match(html, /priority: Low/)
    assert.match(html, /assignee: Sam Taylor/)
    assert.match(html, /due date:/)
  }
})

test('delete confirmation describes task-history consequences and is safe until confirmed', () => {
  const f = fixture()
  const writes = f.storage.writes
  let calls = 0
  const html = component(DeleteDialog, { task: f.store.getState().data.tasks['task-resume'], error: 'Failure', onClose: () => calls++, onConfirm: () => calls++ }, f)
  assert.match(html, /deletion entry will remain/)
  assert.match(html, /cannot be undone/)
  assert.match(html, /autofocus=""[^>]*>Cancel/)
  assert.match(html, /role="alert"/)
  assert.equal(calls, 0)
  assert.equal(f.storage.writes, writes)
})

test('confirmed task deletion removes linked history, records deletion, and recovers old URLs', async () => {
  const f = fixture()
  ok(f.store.getState().changeTaskStatus('task-resume', 'done'))
  ok(f.store.getState().deleteTask('task-resume'))
  assert.equal(selectors.selectActivities(f.store.getState().data, { taskId: 'task-resume' }).length, 0)
  assert.match(await renderPage('/tasks/task-resume', f), /Task not found/)
  assert.doesNotMatch(await renderPage(PATH, f), /Review resume with a peer/)
  assert.match(await renderPage(`/projects/${PROJECT}`, f), /Deleted task: Review resume with a peer/)
  assert.equal(selectors.selectProjectStats(f.store.getState().data, PROJECT).progress, 50)
})

test('archived project tasks remain readable while mutation controls and actions are blocked', async () => {
  const f = fixture()
  ok(f.store.getState().archiveProject(PROJECT))
  const list = await renderPage(PATH, f)
  assert.match(list, /Review resume with a peer/)
  assert.doesNotMatch(list, /New task|aria-label="Status for|aria-label="Edit Review/)
  const detail = await renderPage('/tasks/task-resume', f)
  assert.match(detail, /read-only task/)
  assert.doesNotMatch(detail, /aria-label="Edit Review|aria-label="Delete Review/)
  assert.equal(forms.submitTaskDraft(f.store.getState(), draft(), PROJECT).ok, false)
  assert.equal(f.store.getState().deleteTask('task-resume').ok, false)
  ok(f.store.getState().restoreProject(PROJECT))
  assert.match(await renderPage(PATH, f), /New task/)
})

test('missing tasks and project deletion never display fabricated task data', async () => {
  const f = fixture()
  assert.match(await renderPage('/tasks/missing', f), /Task not found/)
  ok(f.store.getState().deleteProject(PROJECT))
  assert.match(await renderPage('/tasks/task-resume', f), /Task not found/)
  assert.match(await renderPage(PATH, f), /Project not found/)
})

test('form prefill includes all fields and column defaults, with no writes on render', () => {
  const f = fixture()
  const state = f.store.getState()
  const project = state.data.projects[PROJECT]
  const writes = f.storage.writes
  const html = component(FormDialog, { project, task: state.data.tasks['task-resume'], onClose: () => {}, onSaved: () => {} }, f)
  for (const field of ['title', 'description', 'status', 'priority', 'assigneeId', 'dueDate']) assert.ok(html.includes(`name="${field}"`))
  assert.match(html, /value="Review resume with a peer"/)
  assert.match(html, /Save changes/)
  const create = component(FormDialog, { project, initialStatus: 'done', onClose: () => {}, onSaved: () => {} }, f)
  assert.match(create, /value="done" selected=""/)
  assert.equal(f.storage.writes, writes)
})

test('stale or mismatched task edits fail without moving or recreating tasks', () => {
  const f = fixture()
  assert.equal(forms.submitTaskDraft(f.store.getState(), draft(), 'project-interviews', 'task-resume').ok, false)
  ok(f.store.getState().deleteTask('task-resume'))
  const result = forms.submitTaskDraft(f.store.getState(), draft(), PROJECT, 'task-resume')
  assert.equal(result.ok, false)
  assert.match(result.message, /not found/)
})

test('completed past-due tasks are not labeled overdue and unassigned tasks show no-date state', async () => {
  const f = fixture()
  assert.doesNotMatch(await renderPage('/tasks/task-application', f), / · Overdue/)
  const html = await renderPage('/tasks/task-notes', f)
  assert.match(html, /Unassigned/)
  assert.match(html, /No due date/)
  assert.match(await renderPage('/tasks/task-resume', f), / · Overdue/)
})

test('task edits survive write failure in memory and cannot overwrite corrupt saved data', () => {
  const f = fixture()
  f.storage.fail = true
  const id = ok(forms.submitTaskDraft(f.store.getState(), draft(), PROJECT))
  assert.ok(f.store.getState().data.tasks[id])
  assert.equal(f.store.getState().persistence.status, 'unsaved')
  const invalid = fixture('broken save')
  ok(forms.submitTaskDraft(invalid.store.getState(), draft(), PROJECT))
  assert.equal(invalid.values.get('taskflow.workspace'), 'broken save')
})

test('task titles and descriptions remain escaped in list, board, and details', async () => {
  const f = fixture()
  const id = ok(forms.submitTaskDraft(f.store.getState(), { ...draft('<script>bad</script>'), description: '<img src=x onerror=bad>' }, PROJECT))
  for (const path of [PATH, `${PATH}?view=board`, `/tasks/${id}`]) {
    const html = await renderPage(path, f)
    assert.match(html, /&lt;script&gt;/)
    assert.doesNotMatch(html, /<script>|<img /)
  }
})
