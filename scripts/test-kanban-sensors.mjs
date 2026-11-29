import assert from 'node:assert/strict'
import { before, after, afterEach, test } from 'node:test'
import { createServer } from 'vite'
import { PointerSensor, KeyboardSensor, closestCenter } from '@dnd-kit/core'

// Genuine dnd-kit sensors receive synthetic events on EventTargets. Rectangles
// are fixtures: this exercises sensor/collision/store contracts, not browser QA.
let server, config, board, createStore, selectors
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  config = await server.ssrLoadModule('/src/features/tasks/kanbanSensors.ts')
  board = await server.ssrLoadModule('/src/features/tasks/boardDnd.ts')
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  selectors = await server.ssrLoadModule('/src/store/selectors.ts')
})
afterEach(() => { delete globalThis.window; delete globalThis.document })
after(async () => { await server?.close() })

class KeyInput extends Event {
  constructor(code) { super('keydown', { cancelable: true }); this.code = code }
}
class PointerInput extends Event {
  constructor(type, x, y, pointerType = 'mouse', extra = {}) {
    super(type, { cancelable: true })
    Object.assign(this, { clientX: x, clientY: y, pointerType, isPrimary: true, button: 0, ...extra })
  }
}
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height })
const ref = (current) => ({ current })
const pause = () => new Promise((resolve) => setTimeout(resolve, 0))

function harness() {
  const doc = new EventTarget()
  doc.getSelection = () => null
  doc.documentElement = { classList: { toggle() {} }, style: {} }
  const win = new EventTarget()
  win.document = doc
  win.KeyboardEvent = KeyInput
  globalThis.document = doc
  globalThis.window = win
  const handle = new EventTarget()
  let sequence = 0
  const saved = new Map()
  const storage = { writes: 0, getItem: (key) => saved.get(key) ?? null, setItem(key, value) { this.writes++; saved.set(key, value) } }
  const options = { storage, now: () => new Date('2026-11-28T12:00:00.000Z'), initialTheme: 'light', createId: () => `sensor-${++sequence}` }
  const store = createStore(options)
  const task = store.getState().data.tasks['task-resume']
  const snapshot = { taskId: task.id, projectId: task.projectId, sourceStatus: task.status }
  const active = { id: task.id, data: ref({ ...snapshot, title: task.title }), rect: ref(null) }
  // Unequal heights reproduce the initial closest-center misclassification.
  const rects = new Map([
    [board.columnId('todo'), rect(0, 0, 280, 1800)],
    [board.columnId('in_progress'), rect(300, 0, 280, 320)],
    [board.columnId('done'), rect(600, 0, 280, 320)],
  ])
  const containers = [...rects].map(([id, measured]) => ({ id, key: id, disabled: false, data: ref({}), rect: ref(measured), node: ref(null) }))
  const initialRect = rect(20, 80, 240, 80)
  const context = ref({ active, collisionRect: initialRect, over: null, droppableRects: rects, droppableContainers: new Map(containers.map((c) => [c.id, c])), scrollableAncestors: [] })
  let drag = null
  let pointer = null
  let result = null
  let starts = 0
  let moves = 0
  let cancels = 0
  let notifications = 0
  store.subscribe(() => notifications++)
  const collisionArgs = () => ({ active, collisionRect: context.current.collisionRect, droppableRects: rects, droppableContainers: containers, pointerCoordinates: pointer })
  const updateOver = () => {
    const hit = config.boardCollisionDetection(collisionArgs())[0]
    context.current.over = hit ? { id: hit.id } : null
  }
  const props = {
    active: task.id,
    activeNode: { id: task.id, key: task.id, node: ref(null), activatorNode: ref(handle), data: active.data },
    context,
    onAbort: () => { drag = null },
    onPending() {},
    onStart: () => { starts++; drag = snapshot; updateOver() },
    onMove: () => { moves++ },
    onCancel: () => { cancels++; drag = null },
    onEnd: () => { if (drag) result = board.applyBoardDrop(store.getState(), task.projectId, drag, context.current.over?.id); drag = null },
  }
  function pointerSensor(pointerType = 'mouse', extra = {}) {
    const down = new PointerInput('pointerdown', 40, 100, pointerType, extra)
    Object.defineProperty(down, 'target', { value: handle })
    const accepted = PointerSensor.activators[0].handler({ nativeEvent: down }, config.pointerSensorOptions)
    if (!accepted) return null
    return new PointerSensor({ ...props, event: down, options: config.pointerSensorOptions, onMove: (position) => { moves++; pointer = position; updateOver() } })
  }
  function pointerEvent(type, x, y, pointerType = 'mouse') { doc.dispatchEvent(new PointerInput(type, x, y, pointerType)) }
  async function keyboardSensor(code = 'Space') {
    const event = new KeyInput(code)
    Object.defineProperty(event, 'target', { value: handle })
    assert.equal(KeyboardSensor.activators[0].handler({ nativeEvent: event, target: handle, preventDefault: () => event.preventDefault() }, config.keyboardSensorOptions, { active: props.activeNode }), true)
    const sensor = new KeyboardSensor({ ...props, event, options: config.keyboardSensorOptions, onMove: (delta) => {
      moves++
      context.current.collisionRect = rect(initialRect.left + delta.x, initialRect.top + delta.y, initialRect.width, initialRect.height)
      updateOver()
    } })
    await pause() // KeyboardSensor installs its document listener next tick.
    return sensor
  }
  return { doc, store, storage, options, context, handle, pointerSensor, pointerEvent, keyboardSensor,
    key: (code) => { const event = new KeyInput(code); doc.dispatchEvent(event); return event },
    collisionArgs, result: () => result, counts: () => ({ starts, moves, cancels, notifications }) }
}

for (const type of ['mouse', 'touch']) {
  test(`real PointerSensor ${type} events commit one move with progress, history, and reload persistence`, () => {
    const h = harness()
    assert.ok(h.pointerSensor(type))
    h.pointerEvent('pointermove', 44, 100, type)
    assert.equal(h.counts().starts, 0)
    h.pointerEvent('pointermove', 50, 100, type)
    assert.equal(h.counts().starts, 1)
    h.pointerEvent('pointermove', 740, 160, type)
    assert.equal(h.counts().notifications, 0, 'Hover must not mutate')
    h.pointerEvent('pointerup', 740, 160, type)
    assert.equal(h.result().kind, 'moved')
    assert.equal(h.counts().notifications, 1)
    assert.equal(selectors.selectProjectStats(h.store.getState().data, 'project-placement').progress, 67)
    assert.match(selectors.selectActivities(h.store.getState().data, { taskId: 'task-resume' })[0].message, /status: Done/)
    assert.equal(createStore(h.options).getState().data.tasks['task-resume'].status, 'done')
    assert.equal(h.storage.writes, 2, 'One seed plus one accepted move')
  })
}

test('pointer outside-column and same-column drops do not mutate or add history', () => {
  for (const [x, expected] of [[1000, 'ignored'], [140, 'ignored']]) {
    const h = harness()
    h.pointerSensor()
    h.pointerEvent('pointermove', 50, 100)
    h.pointerEvent('pointermove', x, 160)
    h.pointerEvent('pointerup', x, 160)
    assert.equal(h.result().kind, expected)
    assert.equal(h.counts().notifications, 0)
    assert.equal(h.storage.writes, 1)
  }
})

test('touch pointercancel and mouse Escape cancel without a store write', () => {
  for (const type of ['touch', 'mouse']) {
    const h = harness()
    h.pointerSensor(type)
    h.pointerEvent('pointermove', 50, 100, type)
    h.pointerEvent('pointermove', 740, 160, type)
    if (type === 'touch') h.pointerEvent('pointercancel', 740, 160, type)
    else h.key('Escape')
    assert.equal(h.counts().cancels, 1)
    assert.equal(h.counts().notifications, 0)
    assert.equal(h.storage.writes, 1)
  }
})

test('a click below activation threshold and non-primary/right-button input cannot move a task', () => {
  const h = harness()
  assert.equal(h.pointerSensor('mouse', { button: 2 }), null)
  assert.equal(h.pointerSensor('touch', { isPrimary: false }), null)
  h.pointerSensor()
  h.pointerEvent('pointermove', 44, 100)
  h.pointerEvent('pointerup', 44, 100)
  assert.equal(h.counts().starts, 0)
  assert.equal(h.counts().notifications, 0)
})

test('unequal column heights keep keyboard pickup in the source column', async () => {
  const h = harness()
  assert.equal(closestCenter(h.collisionArgs())[0].id, 'kanban-column:in_progress', 'Reproduces prepared collision bug')
  await h.keyboardSensor()
  assert.equal(h.context.current.over.id, 'kanban-column:todo')
  h.key('Space')
  assert.equal(h.result().kind, 'ignored')
  assert.equal(h.counts().notifications, 0)
})

test('real KeyboardSensor arrows reach empty columns and Enter commits to the store', async () => {
  const h = harness()
  await h.keyboardSensor('Enter')
  h.key('ArrowRight')
  assert.equal(h.context.current.over.id, 'kanban-column:in_progress')
  h.key('ArrowRight')
  assert.equal(h.context.current.over.id, 'kanban-column:done')
  h.key('ArrowLeft')
  assert.equal(h.context.current.over.id, 'kanban-column:in_progress')
  assert.equal(h.counts().notifications, 0)
  h.key('Enter')
  assert.equal(h.result().kind, 'moved')
  assert.equal(h.store.getState().data.tasks['task-resume'].status, 'in_progress')
  assert.equal(h.counts().notifications, 1)
})

test('keyboard Escape and Tab cancel rather than accepting a pending status change', async () => {
  for (const code of ['Escape', 'Tab']) {
    const h = harness()
    await h.keyboardSensor()
    h.key('ArrowRight')
    h.key(code)
    assert.equal(h.counts().cancels, 1)
    assert.equal(h.counts().notifications, 0)
    assert.equal(h.store.getState().data.tasks['task-resume'].status, 'todo')
  }
})

test('keyboard boundary arrows are consumed and never wrap the board', async () => {
  const h = harness()
  await h.keyboardSensor()
  assert.equal(h.key('ArrowLeft').defaultPrevented, true)
  assert.equal(h.counts().moves, 0)
  h.key('ArrowRight'); h.key('ArrowRight')
  assert.equal(h.key('ArrowRight').defaultPrevented, true)
  assert.equal(h.context.current.over.id, 'kanban-column:done')
  h.key('Escape')
})

test('archiving after pointer pickup rejects the final drop', () => {
  const h = harness()
  h.pointerSensor()
  h.pointerEvent('pointermove', 50, 100)
  h.pointerEvent('pointermove', 740, 160)
  h.store.getState().archiveProject('project-placement')
  const writes = h.storage.writes
  h.pointerEvent('pointerup', 740, 160)
  assert.equal(h.result().kind, 'rejected')
  assert.equal(h.storage.writes, writes)
  assert.equal(h.store.getState().data.tasks['task-resume'].status, 'todo')
})
