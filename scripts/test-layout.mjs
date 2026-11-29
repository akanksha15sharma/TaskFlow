import assert from 'node:assert/strict'
import { after, before, afterEach, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { loadFixtureStore } from './fixtures/store.mjs'

// Repeatable route/render checks without a listening socket or DOM package.
// These do not substitute for visual, keyboard, or native-dialog browser QA.
let server
let routes
let Provider, store
const routers = []

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    appType: 'custom',
  })
  ;({ appRoutes: routes } = await server.ssrLoadModule('/src/app/router.tsx'))
  ;({ TaskFlowStoreProvider: Provider } = await server.ssrLoadModule('/src/store/useTaskFlowStore.ts'))
  const factory = await loadFixtureStore(server)
  const values = new Map()
  store = factory({ storage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } })
})

afterEach(() => {
  for (const router of routers.splice(0)) router.dispose()
  delete globalThis.window
  delete globalThis.document
})

after(async () => { await server?.close() })

async function open(path, options = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path], ...options })
  routers.push(router)
  if (!router.state.initialized) {
    await new Promise((resolve) => {
      const unsubscribe = router.subscribe((state) => {
        if (state.initialized && state.navigation.state === 'idle') { unsubscribe(); resolve() }
      })
    })
  }
  return router
}

const render = (router) => renderToStaticMarkup(createElement(Provider, { store }, createElement(RouterProvider, { router })))

function links(html) {
  return [...html.matchAll(/<a\b([^>]+)>([\s\S]*?)<\/a>/g)].map((match) => ({
    href: match[1].match(/href="([^"]+)"/)?.[1].replaceAll('&amp;', '&'),
    current: match[1].match(/aria-current="([^"]+)"/)?.[1],
    label: match[1].match(/aria-label="([^"]+)"/)?.[1] ?? match[2].replace(/<[^>]+>/g, '').trim(),
  }))
}

async function follow(router, label) {
  const target = links(render(router)).find((link) => link.label === label)
  assert.ok(target?.href, `Missing link: ${label}`)
  await router.navigate(target.href)
}

test('root redirects to Dashboard using replace rather than adding a history entry', async () => {
  const router = await open('/', { initialEntries: ['/projects', '/'], initialIndex: 1 })
  assert.equal(router.state.location.pathname, '/dashboard')
  assert.match(render(router), /<h1[^>]*>Dashboard<\/h1>/)
  await router.navigate(-1)
  assert.equal(router.state.location.pathname, '/projects')
})

test('every planned page and nested route renders a single page heading in the shared shell', async () => {
  const cases = [
    ['/dashboard', 'Dashboard', 'Upcoming deadlines'],
    ['/projects', 'Projects', 'Search projects'],
    ['/projects/project-placement', 'Placement preparation', 'Project overview'],
    ['/projects/project-placement/tasks?view=board', 'Placement preparation', 'Project tasks'],
    ['/tasks/task-portfolio', 'Rehearse portfolio walkthrough', 'Task information'],
    ['/my-tasks', 'My Tasks', 'Search my tasks'],
    ['/settings', 'Settings', 'Appearance'],
  ]
  for (const [path, title, content] of cases) {
    const router = await open(path)
    const html = render(router)
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`), path)
    assert.ok(html.includes(content), path)
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, path)
    assert.equal((html.match(/<main\b/g) ?? []).length, 1, path)
    assert.ok(html.includes('Workspace sidebar'), path)
    assert.ok(html.includes('Skip to main content'), path)
    assert.ok(html.includes('Mobile navigation'), path)
  }
})

test('sidebar links navigate to their pages and expose the active destination', async () => {
  const router = await open('/dashboard')
  for (const [label, path] of [['Projects', '/projects'], ['My Tasks', '/my-tasks'], ['Settings', '/settings'], ['Dashboard', '/dashboard']]) {
    await follow(router, label)
    assert.equal(router.state.location.pathname, path)
    const active = links(render(router)).filter((link) => link.label === label)
    assert.ok(active.length > 0)
    assert.ok(active.every((link) => link.current === 'page'))
  }
})

test('project cards, Overview/Tasks tabs, and task-details links form a working navigation path', async () => {
  const router = await open('/projects')
  await follow(router, 'Open Placement preparation')
  assert.equal(router.state.location.pathname, '/projects/project-placement')
  assert.equal(links(render(router)).find((link) => link.label === 'Overview').current, 'page')
  await follow(router, 'Tasks')
  assert.equal(router.state.location.pathname, '/projects/project-placement/tasks')
  assert.equal(links(render(router)).find((link) => link.label === 'Tasks').current, 'page')
  assert.equal(links(render(router)).find((link) => link.label === 'Overview').current, undefined)
  await follow(router, 'Overview')
  assert.equal(router.state.location.pathname, '/projects/project-placement')
  await follow(router, 'Rehearse portfolio walkthrough')
  assert.equal(router.state.location.pathname, '/tasks/task-portfolio')
  assert.ok(links(render(router)).some((link) => link.label === 'Projects' && link.current === 'location'))
  await follow(router, 'Open project tasks')
  assert.equal(router.state.location.pathname, '/projects/project-placement/tasks')
})

test('history back and forward restore route state and page content', async () => {
  const router = await open('/dashboard')
  await follow(router, 'Projects')
  await follow(router, 'My Tasks')
  await router.navigate(-1)
  assert.equal(router.state.location.pathname, '/projects')
  assert.match(render(router), /Search projects/)
  await router.navigate(1)
  assert.equal(router.state.location.pathname, '/my-tasks')
  assert.match(render(router), /Search my tasks/)
})

test('unknown root and nested paths retain navigation and provide working recovery links', async () => {
  for (const path of ['/unknown', '/projects/example/unknown']) {
    const router = await open(path)
    assert.match(render(router), /Page not found/)
    await follow(router, 'Back to Dashboard')
    assert.equal(router.state.location.pathname, '/dashboard')
  }
})

test('unknown project IDs show recovery instead of fabricated project data', async () => {
  const router = await open('/projects/%3Cpreview%3E')
  assert.match(render(router), /Project not found/)
  assert.equal(links(render(router)).some((link) => link.label === 'Overview'), false)
  await follow(router, 'Browse Projects')
  assert.equal(router.state.location.pathname, '/projects')
})

test('desktop and mobile navigation expose matching primary destinations and labeled controls', async () => {
  const html = render(await open('/dashboard'))
  for (const label of ['Dashboard', 'Projects', 'My Tasks', 'Settings']) {
    const destinations = links(html).filter((link) => link.label === label)
    assert.equal(destinations.length, 2, label)
    assert.equal(destinations[0].href, destinations[1].href, label)
  }
  assert.match(html, /aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-navigation"/)
  assert.match(html, /<dialog[^>]*aria-label="Mobile navigation"/)
  assert.match(html, /aria-label="Close navigation"/)
})

test('Tailwind compiles the layout and dark-theme styles', async () => {
  const transformed = await server.transformRequest('/src/styles/globals.css')
  assert.ok(transformed?.code.includes('mobile-drawer'))
  assert.ok(transformed.code.includes('::backdrop'))
  assert.ok(transformed.code.includes('prefers-reduced-motion'))
  assert.ok(transformed.code.includes('64rem'))
  assert.ok(transformed.code.includes('--background'))
})
