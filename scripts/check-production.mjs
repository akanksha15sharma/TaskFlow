import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')
assert.ok(existsSync(resolve(dist, 'index.html')), 'Run npm run build before checking production artifacts.')
const html = readFileSync(resolve(dist, 'index.html'), 'utf8')
assert.match(html, /<title>TaskFlow/)
assert.match(html, /property="og:title"/)
assert.doesNotMatch(html, /\/src\/main.tsx|localhost|vite\.svg/)
const refs = [...html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)].map(match => match[1])
assert.ok(refs.some(path => path.endsWith('.js')), 'The built HTML needs a JavaScript entry.')
assert.ok(refs.some(path => path.endsWith('.css')), 'The built HTML needs compiled styles.')
assert.ok(refs.includes('/favicon.svg'), 'The production favicon must be referenced.')
for (const path of refs) assert.ok(existsSync(resolve(dist, `.${path}`)), `Missing production asset: ${path}`)
assert.equal(readFileSync(resolve(dist, 'favicon.svg'), 'utf8'), readFileSync(resolve(root, 'public/favicon.svg'), 'utf8'))
const assets = readdirSync(resolve(dist, 'assets'))
assert.ok(assets.some(file => /^DashboardPage-.*\.js$/.test(file)), 'Keep the dashboard/chart code split from the entry.')
assert.ok(!assets.some(file => file.endsWith('.map')), 'Production source maps should remain disabled.')
console.log(`Production artifact checks passed: ${refs.length} HTML assets resolve, favicon copied, dashboard chunk separate, source maps disabled.`)
