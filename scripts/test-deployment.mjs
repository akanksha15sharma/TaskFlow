import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))

test('Vercel uses the locked install and static Vite build with SPA fallback', () => {
  const config = JSON.parse(read('vercel.json'))
  assert.equal(config.framework, 'vite')
  assert.equal(config.installCommand, 'npm ci')
  assert.equal(config.buildCommand, 'npm run build')
  assert.equal(config.outputDirectory, 'dist')
  assert.deepEqual(config.rewrites, [{ source: '/(.*)', destination: '/index.html' }])
  const route = new RegExp(`^${config.rewrites[0].source}$`)
  for (const path of ['/dashboard', '/projects/project-placement/tasks', '/tasks/task-resume', '/my-tasks', '/settings', '/unknown']) assert.ok(route.test(path), path)
})
test('Node configuration and lockfile agree with the tested deployment major', () => {
  assert.equal(read('.nvmrc').trim(), '22')
  assert.equal(pkg.engines.node, '>=22.12.0 <23')
  const lock = JSON.parse(read('package-lock.json'))
  assert.equal(lock.packages[''].engines.node, pkg.engines.node)
  assert.deepEqual(lock.packages[''].dependencies, pkg.dependencies)
  assert.deepEqual(lock.packages[''].devDependencies, pkg.devDependencies)
})
test('HTML contains production metadata, local favicon and JavaScript fallback', () => {
  const html = read('index.html')
  assert.match(html, /<html lang="en">/)
  for (const name of ['description', 'viewport', 'theme-color', 'twitter:card']) assert.ok(html.includes(`name="${name}"`))
  for (const name of ['og:title', 'og:description', 'og:type', 'og:site_name']) assert.ok(html.includes(`property="${name}"`))
  assert.match(html, /rel="icon"[^>]*href="\/favicon.svg"/)
  assert.match(html, /<noscript>TaskFlow needs JavaScript/)
  assert.match(read('public/favicon.svg'), /viewBox="0 0 64 64"/)
  assert.doesNotMatch(html, /YOUR[-_]|localhost|scaffold|vite\.svg/)
})
test('Git exclusions cover generated/private files without excluding required source and lockfile', () => {
  const rules = read('.gitignore').split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'))
  for (const rule of ['node_modules/', 'dist/', '.env', '.env.*', '!.env.example', '.vercel/', 'coverage/', '*.log', 'taskflow-backup*.json', '*.tsbuildinfo']) assert.ok(rules.includes(rule), rule)
  for (const file of ['package-lock.json', 'vercel.json', '.nvmrc', 'public/', 'src/', 'docs/', '.github/']) assert.ok(!rules.includes(file), `${file} must remain publishable`)
})
test('CI verifies the lockfile install, tests, build and artifact checks without deployment credentials', () => {
  const ci = read('.github/workflows/ci.yml')
  assert.match(ci, /contents: read/)
  assert.match(ci, /node-version-file: .nvmrc/)
  assert.match(ci, /run: npm ci/)
  assert.match(ci, /run: npm run verify/)
  assert.equal(pkg.scripts.verify, 'npm test && npm run build && npm run check:production')
  assert.doesNotMatch(ci, /VERCEL_TOKEN|pull_request_target|secrets\./)
})
