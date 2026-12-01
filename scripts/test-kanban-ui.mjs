import { loadFixtureStore } from './fixtures/store.mjs'
import assert from 'node:assert/strict'
import { before, after, afterEach, test } from 'node:test'
import { existsSync } from 'node:fs'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'

let server, routes, Provider, createStore
const routers = []
before(async () => {
  assert.ok(existsSync(new URL('../src/features/tasks/KanbanBoard.tsx', import.meta.url)), 'The active KanbanBoard component is missing.')
  server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom' })
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  createStore = await loadFixtureStore(server)
})
afterEach(() => { routers.splice(0).forEach((router) => router.dispose()) })
after(async () => { await server?.close() })

async function render(archived = false, board = true, query = '') {
  const values = new Map()
  const options = { storage: { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) } }
  const store = createStore(options)
  if (archived) store.getState().archiveProject('project-placement')
  const view = createStore(options)
  const router = createMemoryRouter(routes, { initialEntries: [`/projects/project-placement/tasks?view=${board ? 'board' : 'list'}${query}`] })
  routers.push(router)
  return renderToStaticMarkup(createElement(Provider, { store: view }, createElement(RouterProvider, { router })))
}

test('activated board renders genuine dnd-kit handles with normal task controls', async () => {
  const html = await render()
  assert.match(html, /aria-label="Move Review resume with a peer"/)
  assert.match(html, /aria-label="Status for Review resume with a peer"/)
  assert.match(html, /aria-label="Edit Review resume with a peer"/)
  assert.match(html, /Left\/Right/)
  for (const status of ['To Do', 'In Progress', 'Done']) assert.ok(html.includes(`${status} (1)`))
})
test('archived board has no drag activators or mutation controls', async () => {
  const html = await render(true)
  assert.doesNotMatch(html, /aria-label="Move |aria-label="Status for |Add task in /)
  assert.match(html, /tasks are read-only/)
})
test('list view keeps its previous controls and has no drag handles', async () => {
  const html = await render(false, false)
  assert.doesNotMatch(html, /aria-label="Move /)
  assert.match(html, /aria-label="Status for Review resume with a peer"/)
})

test('empty columns use neutral copy while the page explains unmatched filters', async () => {
  const html = await render(false, true, '&q=nothing-matches')
  assert.equal((html.match(/No tasks in this column\./g) ?? []).length, 3)
  assert.match(html, /No matching tasks/)
  assert.match(html, /Clear filters/)
})
