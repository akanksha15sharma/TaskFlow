import assert from 'node:assert/strict'
import { before, after, afterEach, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'

let server, createStore, Provider, routes, filters, selectors, forms, FormDialog, dates
const routers = []
const NOW = new Date()
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ TaskFormDialog: FormDialog } = await server.ssrLoadModule('/src/features/tasks/TaskFormDialog.tsx'))
  filters = await server.ssrLoadModule('/src/features/my-tasks/myTaskFilters.ts')
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
  forms = await server.ssrLoadModule('/src/features/tasks/taskForm.ts')
  dates = await server.ssrLoadModule('/src/lib/dates.ts')
})
afterEach(() => { routers.splice(0).forEach((router) => router.dispose()) })
after(async () => { await server?.close() })

function fixture(raw = null) {
  let id = 0
  const values = new Map(raw === null ? [] : [['taskflow.workspace', raw]])
  const storage = { writes: 0, fail: false, getItem: (key) => values.get(key) ?? null, setItem(key, value) { if (this.fail) throw new Error('Quota'); this.writes++; values.set(key, value) } }
  const options = { storage, now: () => new Date(NOW), initialTheme: 'light', createId: () => `my-task-${++id}` }
  const store = createStore(options)
  const model = (query = '', today = dates.localDate(NOW)) => filters.selectMyTaskContent(store.getState().data, filters.readMyTaskFilters(new URLSearchParams(query), store.getState().data), today)
  return { store, options, storage, values, model }
}
const ok = (result) => { assert.equal(result.ok, true, result.error ?? result.message); return result.value ?? result.id }
const ids = (model) => model.tasks.map((task) => task.id)
async function page(query, f) {
  const store = createStore(f.options)
  const router = createMemoryRouter(routes, { initialEntries: [`/my-tasks${query ? `?${query}` : ''}`] })
  routers.push(router)
  if (!router.state.initialized) await new Promise((resolve) => { const stop = router.subscribe((s) => { if (s.initialized) { stop(); resolve() } }) })
  return { router, render: () => renderToStaticMarkup(createElement(Provider, { store }, createElement(RouterProvider, { router }))) }
}
const html = async (query, f) => (await page(query, f)).render()

test('base scope includes only current-user tasks across active projects, including completed work', async () => {
  const f = fixture()
  assert.deepEqual(ids(f.model()), ['task-resume', 'task-application', 'task-portfolio', 'task-arrays'])
  assert.equal(f.model().total, 4)
  assert.equal(f.model().overdue, 1)
  const rendered = await html('', f)
  assert.match(rendered, /aria-label="My task list"/)
  assert.match(rendered, /Showing 4 of 4 assigned tasks/)
  assert.match(rendered, /Prepare application checklist/)
  for (const excluded of ['Host a mock interview', 'Review SQL joins', 'Organize revision notes', 'Collect workshop feedback']) assert.ok(!rendered.includes(excluded), excluded)
})

test('shared rows expose project context, task details, editing, deletion, and quick status controls', async () => {
  const rendered = await html('', fixture())
  assert.match(rendered, /href="\/projects\/project-placement"/)
  assert.match(rendered, /href="\/projects\/project-interviews"/)
  assert.match(rendered, /href="\/tasks\/task-resume"/)
  assert.match(rendered, /aria-label="Status for Review resume with a peer"/)
  assert.match(rendered, /aria-label="Edit Review resume with a peer"/)
  assert.match(rendered, /aria-label="Delete Review resume with a peer"/)
  assert.doesNotMatch(rendered, /All assignees|Task view/)
})

test('search is trimmed/case-insensitive and combines with project, status, priority, and deadline', async () => {
  const f = fixture()
  const query = 'q=%20RESUME%20&project=project-placement&status=todo&priority=high&deadline=overdue'
  assert.deepEqual(ids(f.model(query)), ['task-resume'])
  const rendered = await html(query, f)
  assert.match(rendered, /Showing 1 of 4 assigned tasks/)
  assert.match(rendered, /Review resume with a peer/)
  assert.doesNotMatch(rendered, /Rehearse portfolio walkthrough/)
})

test('deadline filters respect overdue/today/upcoming boundaries and exclude completed/undated tasks', () => {
  const f = fixture()
  assert.deepEqual(ids(f.model('deadline=overdue')), ['task-resume'])
  assert.deepEqual(ids(f.model('deadline=today')), ['task-portfolio'])
  assert.deepEqual(ids(f.model('deadline=next7days')), ['task-portfolio', 'task-arrays'])
  const today = dates.localDate(NOW)
  const seven = ok(f.store.getState().createTask({ projectId: 'project-placement', title: 'Day seven', assigneeId: 'user-you', dueDate: dates.addDays(today, 7) }))
  const eight = ok(f.store.getState().createTask({ projectId: 'project-placement', title: 'Day eight', assigneeId: 'user-you', dueDate: dates.addDays(today, 8) }))
  assert.ok(ids(f.model('deadline=next7days')).includes(seven))
  assert.ok(!ids(f.model('deadline=next7days')).includes(eight))
  assert.deepEqual(ids(f.model('deadline=overdue', dates.addDays(today, 1))), ['task-resume', 'task-portfolio'])
  assert.equal(f.model('status=done&deadline=today').tasks.length, 0)
})

test('undated assignments remain in All and completed past dates do not show overdue indicators', async () => {
  const f = fixture()
  ok(f.store.getState().assignTask('task-notes', 'user-you'))
  assert.equal(f.model().total, 5)
  assert.ok(ids(f.model()).includes('task-notes'))
  assert.ok(!ids(f.model('deadline=next7days')).includes('task-notes'))
  assert.match(await html('q=notes', f), /No due date/)
  assert.doesNotMatch(await html('q=application', f), / · Overdue/)
  assert.match(await html('q=resume', f), / · Overdue/)
})

test('due-date, priority, and creation sorts are deterministic with undated tasks last', () => {
  const f = fixture()
  assert.deepEqual(ids(f.model('sort=dueDate&direction=desc')), ['task-arrays', 'task-portfolio', 'task-application', 'task-resume'])
  assert.deepEqual(ids(f.model('sort=priority&direction=desc')), ['task-resume', 'task-portfolio', 'task-arrays', 'task-application'])
  assert.deepEqual(ids(f.model('sort=priority&direction=asc')), ['task-application', 'task-resume', 'task-portfolio', 'task-arrays'])
  const newest = ok(f.store.getState().createTask({ projectId: 'project-placement', title: 'New assignment', assigneeId: 'user-you' }))
  assert.equal(ids(f.model('sort=createdAt&direction=desc'))[0], newest)
  for (const direction of ['asc', 'desc']) assert.equal(ids(f.model(`sort=dueDate&direction=${direction}`)).at(-1), newest)
  ok(f.store.getState().updateTask('task-arrays', { dueDate: f.store.getState().data.tasks['task-portfolio'].dueDate }))
  const sorted = ids(f.model('sort=priority&direction=desc'))
  assert.ok(sorted.indexOf('task-arrays') < sorted.indexOf('task-portfolio'))
})

test('invalid filters safely default while unknown/archived project selections remain explicit empty results', async () => {
  const f = fixture()
  const invalid = f.model('status=blocked&priority=urgent&deadline=no&sort=no&direction=no')
  assert.deepEqual(ids(invalid), ids(f.model()))
  for (const project of ['missing', 'project-archive', '__proto__']) {
    assert.equal(f.model(`project=${project}`).tasks.length, 0)
    const rendered = await html(`project=${project}`, f)
    assert.match(rendered, /Unavailable project/)
    assert.match(rendered, /No matching tasks/)
    assert.match(rendered, /Clear filters/)
  }
})

test('assignee and archive URL tricks cannot widen the current-user active-project scope', () => {
  const f = fixture()
  assert.deepEqual(ids(f.model('assignee=user-alex&projects=all&view=board')), ids(f.model()))
  const data = f.store.getState().data
  const hostile = { ...filters.readMyTaskFilters(new URLSearchParams(), data), assigneeId: 'user-alex', projects: 'all' }
  assert.deepEqual(ids(filters.selectMyTaskContent(data, hostile, dates.localDate(NOW))), ids(f.model()))
})

test('clearing filters preserves unrelated query parameters and does not mutate the input URL', () => {
  const input = new URLSearchParams('q=x&project=missing&status=done&priority=high&deadline=today&sort=priority&direction=desc&context=keep')
  const cleared = filters.clearMyTaskFilters(input)
  assert.equal(cleared.toString(), 'context=keep')
  assert.equal(input.get('q'), 'x')
})

test('filter URLs survive route recreation and memory history back/forward', async () => {
  const f = fixture()
  const route = await page('status=todo', f)
  assert.match(route.render(), /Showing 2 of 4 assigned tasks/)
  await route.router.navigate('/my-tasks?status=done')
  assert.match(route.render(), /Showing 1 of 4 assigned tasks/)
  await route.router.navigate(-1)
  assert.match(route.render(), /Showing 2 of 4 assigned tasks/)
  await route.router.navigate(1)
  assert.match(route.render(), /Showing 1 of 4 assigned tasks/)
  assert.match(await html('status=done', f), /Prepare application checklist/)
})

test('quick status action updates filtered visibility, overdue count, progress, activity, and saved state', async () => {
  const f = fixture()
  let notifications = 0
  const stop = f.store.subscribe(() => notifications++)
  ok(f.store.getState().changeTaskStatus('task-resume', 'done'))
  stop()
  assert.equal(notifications, 1)
  assert.equal(f.model().overdue, 0)
  assert.equal(f.model('status=todo&q=resume').tasks.length, 0)
  assert.match(await html('status=todo&q=resume', f), /No matching tasks/)
  assert.equal(selectors.selectProjectStats(f.store.getState().data, 'project-placement').progress, 67)
  assert.match(selectors.selectActivities(f.store.getState().data, { taskId: 'task-resume' })[0].message, /status: Done/)
  assert.equal(createStore(f.options).getState().data.tasks['task-resume'].status, 'done')
  assert.doesNotMatch(await html('q=resume', f), / · Overdue/)
})

test('shared edit form can clear dates or reassign work without duplicating task records', async () => {
  const f = fixture()
  const task = f.store.getState().data.tasks['task-resume']
  const draft = forms.taskDraft(task)
  ok(forms.submitTaskDraft(f.store.getState(), { ...draft, title: 'Edited assignment', assigneeId: 'user-alex', dueDate: '' }, task.projectId, task.id))
  assert.equal(f.model().total, 3)
  assert.equal(f.store.getState().data.tasks[task.id].dueDate, null)
  assert.doesNotMatch(await html('', f), /Edited assignment/)
  ok(f.store.getState().updateSettings({ currentUserId: 'user-alex' }))
  assert.equal(f.model().total, 2)
  assert.match(await html('', f), /Edited assignment/)
  assert.match(await html('', f), /Tasks assigned to Alex Morgan/)
})

test('unassignment, project archive/restore, and project deletion immediately change membership', async () => {
  const f = fixture()
  ok(f.store.getState().assignTask('task-resume', null))
  assert.equal(f.model().total, 3)
  ok(f.store.getState().archiveProject('project-placement'))
  assert.deepEqual(ids(f.model()), ['task-arrays'])
  assert.match(await html('project=project-placement', f), /Unavailable project/)
  ok(f.store.getState().restoreProject('project-placement'))
  assert.equal(f.model().total, 3)
  ok(f.store.getState().deleteProject('project-placement'))
  assert.deepEqual(ids(f.model()), ['task-arrays'])
})

test('deleting an assigned task updates the list and preserves project-level deletion history', async () => {
  const f = fixture()
  ok(f.store.getState().deleteTask('task-resume'))
  assert.equal(f.model().total, 3)
  assert.doesNotMatch(await html('', f), /Review resume with a peer/)
  assert.equal(selectors.selectProjectStats(f.store.getState().data, 'project-placement').progress, 50)
  assert.ok(selectors.selectActivities(f.store.getState().data, { projectId: 'project-placement' }).some((a) => a.type === 'task_deleted' && a.taskId === null))
})

test('no assignments and no matches are distinct states with useful recovery links', async () => {
  const f = fixture()
  assert.match(await html('q=nothing-matches', f), /No matching tasks/)
  const id = ok(f.store.getState().createUser({ name: 'New Candidate' }))
  ok(f.store.getState().updateSettings({ currentUserId: id }))
  const empty = await html('', f)
  assert.match(empty, /No assigned tasks/)
  assert.match(empty, /href="\/projects"/)
  assert.doesNotMatch(empty, /aria-label="Status for /)
})

test('shared form prefill does not write data, and invalid/stale submissions remain safe', () => {
  const f = fixture()
  const state = f.store.getState()
  const task = state.data.tasks['task-resume']
  const writes = f.storage.writes
  const rendered = renderToStaticMarkup(createElement(Provider, { store: f.store }, createElement(FormDialog, { project: state.data.projects[task.projectId], task, onClose: () => {}, onSaved: () => {} })))
  assert.match(rendered, /value="Review resume with a peer"/)
  assert.equal(f.storage.writes, writes)
  assert.equal(forms.submitTaskDraft(state, { ...forms.taskDraft(task), title: ' ' }, task.projectId, task.id).ok, false)
  ok(f.store.getState().archiveProject(task.projectId))
  assert.equal(forms.submitTaskDraft(f.store.getState(), forms.taskDraft(task), task.projectId, task.id).ok, false)
})

test('failed saves retain session status changes and invalid saved data is never overwritten', () => {
  const f = fixture()
  f.storage.fail = true
  ok(f.store.getState().changeTaskStatus('task-resume', 'done'))
  assert.equal(f.store.getState().persistence.status, 'unsaved')
  assert.ok(!ids(f.model('status=todo')).includes('task-resume'))
  const invalid = fixture('corrupt workspace')
  ok(invalid.store.getState().changeTaskStatus('task-resume', 'done'))
  assert.equal(invalid.values.get('taskflow.workspace'), 'corrupt workspace')
})
