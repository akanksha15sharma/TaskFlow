import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server, Charts, StatusChart, PriorityChart, createStore, dashboard, localDate
before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ DistributionCharts: Charts, StatusDistributionChart: StatusChart, PriorityDistributionChart: PriorityChart } = await server.ssrLoadModule('/src/features/dashboard/DistributionCharts.tsx'))
  ;({ createTaskFlowStore: createStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts'))
  ;({ selectDashboardContent: dashboard } = await server.ssrLoadModule('/src/features/dashboard/dashboardSelectors.ts'))
  ;({ localDate } = await server.ssrLoadModule('/src/lib/dates.ts'))
})
after(async () => { await server?.close() })

const NOW = new Date('2026-11-28T12:00:00.000Z')
const svg = (Component, props) => renderToStaticMarkup(createElement(Component, props))
const paths = (html, shape) => [...html.matchAll(/<path\b[^>]*>/g)].filter(([tag]) => tag.includes(`class="recharts-${shape}"`)).map(([tag]) => tag.match(/\bd="([^"]*)"/)?.[1])
const ok = (result) => { assert.equal(result.ok, true, result.error); return result.value }

function fixture() {
  let id = 0
  const values = new Map()
  const options = { storage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }, now: () => new Date(NOW), initialTheme: 'light', createId: () => `chart-${++id}` }
  const store = createStore(options)
  const model = () => dashboard(store.getState().data, localDate(NOW))
  const render = () => { const m = model(); return svg(Charts, { status: m.statusDistribution, priority: m.priorityDistribution, total: m.stats.totalTasks }) }
  return { store, options, model, render }
}

test('genuine Recharts draws status sectors and priority bars with complete readable tables', () => {
  const f = fixture()
  const html = f.render()
  assert.equal((html.match(/<svg\b/g) ?? []).length, 2)
  assert.equal(paths(html, 'sector').length, 3)
  assert.equal(paths(html, 'rectangle').length, 3)
  assert.equal((html.match(/<table\b/g) ?? []).length, 2)
  for (const label of ['To Do', 'In Progress', 'Done', 'Low', 'Medium', 'High', '43%']) assert.ok(html.includes(label), label)
  assert.match(html, /var\(--chart-in_progress\)/)
  assert.match(html, /var\(--chart-high\)/)
})

test('status and priority geometry adapt to narrow and wide measured dimensions', () => {
  const m = fixture().model()
  const pieShapes = new Set()
  const barShapes = new Set()
  for (const width of [240, 320, 480, 720]) {
    const pie = svg(StatusChart, { data: m.statusDistribution, total: m.stats.totalTasks, width, height: 240 })
    const bar = svg(PriorityChart, { data: m.priorityDistribution, width, height: 240 })
    for (const chart of [pie, bar]) {
      const surface = chart.match(/<svg\b[^>]*>/)?.[0]
      assert.ok(surface)
      assert.match(surface, new RegExp(`width="${width}"`))
      assert.match(surface, /height="240"/)
      assert.match(surface, new RegExp(`viewBox="0 0 ${width} 240"`))
      assert.doesNotMatch(chart, /NaN|Infinity/)
    }
    pieShapes.add(JSON.stringify(paths(pie, 'sector')))
    barShapes.add(JSON.stringify(paths(bar, 'rectangle')))
  }
  assert.equal(pieShapes.size, 4)
  assert.equal(barShapes.size, 4)
})

test('collapsed or invalid dimensions render no broken SVG and recover at positive size', () => {
  const m = fixture().model()
  for (const [width, height] of [[0, 240], [320, 0], [-1, 240], [Infinity, 240]]) {
    assert.equal(svg(StatusChart, { data: m.statusDistribution, total: 7, width, height }), '')
    assert.equal(svg(PriorityChart, { data: m.priorityDistribution, width, height }), '')
  }
  assert.match(svg(StatusChart, { data: m.statusDistribution, total: 7, width: 480, height: 240 }), /<svg/)
})

test('responsive frames retain fluid sizing, reserved height, and readable chart alternatives', () => {
  const html = fixture().render()
  assert.equal((html.match(/class="recharts-responsive-container"/g) ?? []).length, 2)
  assert.match(html, /width:100%;height:100%;min-width:0/)
  assert.equal((html.match(/<caption\b/g) ?? []).length, 2)
  assert.equal((html.match(/aria-hidden="true"/g) ?? []).length >= 2, true)
  assert.doesNotMatch(html, /tabindex="0"/i, 'Duplicate visual charts should not add keyboard stops')
})

test('empty and archived-only models show zeros without invented slices or nonfinite shares', () => {
  const f = fixture()
  for (const p of Object.values(f.store.getState().data.projects)) if (p.archivedAt === null) ok(f.store.getState().archiveProject(p.id))
  const html = f.render()
  assert.match(html, /No tasks in active projects yet/)
  assert.doesNotMatch(html, /<svg|NaN|Infinity/)
  assert.equal((html.match(/<table\b/g) ?? []).length, 2)
  assert.ok(f.model().statusDistribution.every((row) => row.value === 0 && row.percentage === 0))
  ok(f.store.getState().restoreProject('project-placement'))
  assert.equal((f.render().match(/<svg\b/g) ?? []).length, 2)
})

test('all-completed tasks draw one valid status sector while keeping other category rows', () => {
  const f = fixture()
  for (const task of Object.values(f.store.getState().data.tasks)) if (f.store.getState().data.projects[task.projectId].archivedAt === null) ok(f.store.getState().changeTaskStatus(task.id, 'done'))
  const html = f.render()
  assert.equal(paths(html, 'sector').length, 1)
  assert.equal(paths(html, 'rectangle').length, 3)
  assert.ok(html.includes('To Do') && html.includes('In Progress') && html.includes('Done'))
  assert.doesNotMatch(html, /NaN|Infinity/)
})

test('store notifications recalculate and render fresh chart geometry after task changes', () => {
  const f = fixture()
  const snapshots = [f.render()]
  const stop = f.store.subscribe(() => snapshots.push(f.render()))
  try {
    ok(f.store.getState().changeTaskStatus('task-resume', 'done'))
    assert.equal(snapshots.length, 2)
    assert.notDeepEqual(paths(snapshots[0], 'sector'), paths(snapshots[1], 'sector'))
    assert.deepEqual(f.model().statusDistribution.map((row) => row.value), [2, 2, 3])
    ok(f.store.getState().updateTask('task-resume', { priority: 'low' }))
    assert.notDeepEqual(paths(snapshots[1], 'rectangle'), paths(snapshots[2], 'rectangle'))
    const id = ok(f.store.getState().createTask({ projectId: 'project-placement', title: 'Chart update', status: 'done', priority: 'high' }))
    assert.equal(f.model().stats.totalTasks, 8)
    ok(f.store.getState().deleteTask(id))
    assert.equal(f.model().stats.totalTasks, 7)
    const restored = createStore(f.options)
    const model = dashboard(restored.getState().data, localDate(NOW))
    assert.deepEqual(model.statusDistribution, f.model().statusDistribution)
    assert.deepEqual(model.priorityDistribution, f.model().priorityDistribution)
  } finally { stop() }
})

test('theme changes preserve chart values and geometry while using shared CSS color tokens', () => {
  const f = fixture()
  const before = f.render()
  const values = f.model().statusDistribution
  ok(f.store.getState().setTheme('dark'))
  const after = f.render()
  assert.deepEqual(f.model().statusDistribution, values)
  assert.deepEqual(paths(before, 'sector'), paths(after, 'sector'))
  for (const token of ['--foreground', '--muted-foreground', '--border', '--chart-todo', '--chart-high', '--card']) assert.ok(after.includes(`var(${token})`), token)
  assert.equal(createStore(f.options).getState().data.settings.theme, 'dark')
})

test('both theme palettes define all category colors with contrast against their card surface', () => {
  const css = readFileSync(new URL('../src/styles/globals.css', import.meta.url), 'utf8')
  const parse = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((match) => [match[1], match[2]]))
  const light = parse(css.match(/:root\s*\{([^}]+)\}/)[1])
  const dark = parse(css.match(/\.dark\s*\{([^}]+)\}/)[1])
  const luminance = (hex) => {
    const rgb = hex.slice(1).match(/../g).map((channel) => parseInt(channel, 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  }
  for (const token of ['chart-todo', 'chart-in_progress', 'chart-done', 'chart-low', 'chart-medium', 'chart-high']) {
    assert.notEqual(light[token], dark[token], token)
    for (const palette of [light, dark]) {
      assert.ok(palette[token] && palette.card)
      const a = luminance(palette[token]), b = luminance(palette.card)
      assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3, token)
    }
  }
})
