// npm run test:server
import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { openDb, makeStore, makeApi } from './index.mjs'

const data = (title) => ({ inProgressWeight: 0.5, projects: [{ id: 'p1', title, songs: [], columns: [], cells: {}, events: [] }] })

async function withServer(fn) {
  const store = makeStore(openDb(':memory:'))
  const api = makeApi(store)
  const server = http.createServer((req, res) => api(req, res, new URL(req.url, 'http://x')))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  try { await fn(base, store) } finally { server.close() }
}
const put = (base, body) => fetch(`${base}/api/state`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('empty server reports version 0 and no data', () => withServer(async (base) => {
  const r = await (await fetch(`${base}/api/state`)).json()
  assert.deepEqual(r, { version: 0, updatedAt: null, data: null })
}))

test('save from the current version bumps it; stale saves get a 409 with the server copy', () => withServer(async (base) => {
  let r = await put(base, { baseVersion: 0, data: data('A'), clientId: 'laptop' })
  assert.equal(r.status, 200)
  assert.equal((await r.json()).version, 1)

  r = await put(base, { baseVersion: 1, data: data('B'), clientId: 'laptop' })
  assert.equal((await r.json()).version, 2)

  // the iPad still thinks it's on version 1
  r = await put(base, { baseVersion: 1, data: data('C'), clientId: 'ipad' })
  assert.equal(r.status, 409)
  const c = await r.json()
  assert.equal(c.version, 2)
  assert.equal(c.data.projects[0].title, 'B')

  const s = await (await fetch(`${base}/api/state`)).json()
  assert.equal(s.data.projects[0].title, 'B')
}))

test('polling with the known version returns no data', () => withServer(async (base) => {
  await put(base, { baseVersion: 0, data: data('A') })
  const r = await (await fetch(`${base}/api/state?known=1`)).json()
  assert.equal(r.unchanged, true)
  assert.equal(r.data, undefined)
}))

test('junk payloads are rejected', () => withServer(async (base) => {
  assert.equal((await put(base, { baseVersion: 0, data: { nope: 1 } })).status, 400)
  assert.equal((await put(base, { data: data('A') })).status, 400)
  const r = await fetch(`${base}/api/state`, { method: 'PUT', body: '{not json' })
  assert.equal(r.status, 400)
}))

test('every save is kept in history for recovery', () => withServer(async (base) => {
  await put(base, { baseVersion: 0, data: data('A') })
  await put(base, { baseVersion: 1, data: data('B') })
  const list = await (await fetch(`${base}/api/history`)).json()
  assert.deepEqual(list.map((h) => h.version), [2, 1])
  const v1 = await (await fetch(`${base}/api/history/1`)).json()
  assert.equal(v1.data.projects[0].title, 'A')
}))

test('artwork: upload an image, then fetch it back', () => withServer(async (base) => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
  let r = await fetch(`${base}/api/images`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: png })
  assert.equal(r.status, 201)
  const { url } = await r.json()
  assert.match(url, /^\/api\/images\/[0-9a-f-]{36}$/)
  r = await fetch(base + url)
  assert.equal(r.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), png)
}))

test('artwork: SVG and other types are refused', () => withServer(async (base) => {
  const r = await fetch(`${base}/api/images`, { method: 'POST', headers: { 'content-type': 'image/svg+xml' }, body: '<svg/>' })
  assert.equal(r.status, 415)
  assert.equal((await fetch(`${base}/api/images/00000000-0000-0000-0000-000000000000`)).status, 404)
}))

const putDoc = (base, tool, body) => fetch(`${base}/api/docs/${tool}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('tool docs: each tool keeps its own versioned document', () => withServer(async (base) => {
  assert.deepEqual(await (await fetch(`${base}/api/docs/patchbay`)).json(), { version: 0, updatedAt: null, data: null })

  let r = await putDoc(base, 'patchbay', { baseVersion: 0, data: { state: { units: [] } } })
  assert.equal((await r.json()).version, 1)
  r = await putDoc(base, 'patchbay', { baseVersion: 0, data: { state: null } })
  assert.equal(r.status, 409)
  assert.deepEqual((await r.json()).data, { state: { units: [] } })

  assert.equal((await (await fetch(`${base}/api/docs/patchbay?known=1`)).json()).unchanged, true)
  assert.equal((await (await fetch(`${base}/api/docs/other`)).json()).version, 0)
  // Punch List's own state is untouched
  assert.equal((await (await fetch(`${base}/api/state`)).json()).version, 0)
}))

test('tool docs: junk and bad names are refused', () => withServer(async (base) => {
  assert.equal((await putDoc(base, 'patchbay', { baseVersion: 0, data: 'x' })).status, 400)
  assert.equal((await putDoc(base, 'patchbay', { data: {} })).status, 400)
  assert.equal((await putDoc(base, 'Bad_Name', { baseVersion: 0, data: {} })).status, 404)
}))
