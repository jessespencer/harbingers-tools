// npm run test:server
import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { openDb, makeStore, makeApi, makeHandler, hostAllowed, parseAllowedHosts } from './index.mjs'

const data = (title) => ({ inProgressWeight: 0.5, projects: [{ id: 'p1', title, songs: [], columns: [], cells: {}, events: [] }] })

/** The real request handler (Host and Origin checks included) over an in-memory database. */
async function withServer(fn, { storeOptions, handlerOptions, wrap = (h) => h } = {}) {
  const db = openDb(':memory:')
  const store = makeStore(db, storeOptions)
  const handle = makeHandler(makeApi(store), { log: () => {}, ...handlerOptions })
  const server = http.createServer(wrap(handle))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  try { await fn(base, store, db) } finally { server.closeAllConnections(); server.close() }
}

/** A raw request, so a test can set (or leave out) Host and Origin, which fetch won't. */
function request(base, { method = 'GET', path = '/api/health', headers = {}, body, setHost = true } = {}) {
  const { port } = new URL(base)
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers, setHost }, (res) => {
      let text = ''
      res.on('data', (c) => { text += c })
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
    })
    req.on('error', reject)
    req.end(body)
  })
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
  const r = await fetch(`${base}/api/state`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{not json' })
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

// ---------- who may talk to it ----------

test('Host: IPs, localhost, short names, .local, .ts.net and listed names are allowed; anything else is not', () => {
  const extra = parseAllowedHosts(' Punch.Example.com:8080 , .home.example.org,')
  assert.deepEqual(extra, ['punch.example.com', '.home.example.org'])
  for (const ok of ['127.0.0.1', '192.168.1.20:4050', '[::1]', '[::1]:4050', '[fe80::1]', 'localhost', 'LOCALHOST:4050',
    'app.localhost', 'pi', 'raspberrypi:4050', 'studio.local', 'pi.tail1234.ts.net:4050', 'punch.example.com', 'home.example.org', 'pi.home.example.org']) {
    assert.ok(hostAllowed(ok, extra), ok)
  }
  for (const bad of [undefined, '', 'evil.com', 'evil.com:4050', '127.0.0.1.evil.com', 'localhost.evil.com', 'example.com', 'xhome.example.org',
    'pi.local.evil.com', 'ts.net.evil.com', '[::1', '[evil.com]', 'a b', 'pi:4050:1']) {
    assert.equal(hostAllowed(bad, extra), false, String(bad))
  }
})

test('Host: requests for another name or no name get a 421, logged once per name', async () => {
  const logs = []
  await withServer(async (base) => {
    const r = await request(base, { headers: { host: 'evil.example' } })
    assert.equal(r.status, 421)
    assert.match(r.text, /PUNCH_ALLOWED_HOSTS/)
    await request(base, { headers: { host: 'evil.example' } })
    await request(base, { path: '/', headers: { host: 'evil.example' } })
    assert.equal(logs.length, 1)
    // no Host at all: Node refuses that over HTTP/1.1, and we refuse it over HTTP/1.0
    assert.equal((await request(base, { setHost: false })).status, 400)
    const socket = net.connect(Number(new URL(base).port), '127.0.0.1')
    socket.end('GET /api/health HTTP/1.0\r\n\r\n')
    let reply = ''
    for await (const c of socket) reply += c
    assert.match(reply, /^HTTP\/1\.1 421 /)
    assert.equal(logs.length, 2)
    assert.equal((await request(base, { headers: { host: 'pi.tail1234.ts.net' } })).status, 200)
    assert.equal((await request(base, { headers: { host: 'punch.example.com' } })).status, 200)
  }, { handlerOptions: { log: (l) => logs.push(l), allowedHosts: ['punch.example.com'] } })
})

const json = (body) => JSON.stringify(body)

test('JSON writes must say so: text/plain (all a no-cors cross-site fetch can send) gets a 415', () => withServer(async (base) => {
  const body = json({ baseVersion: 0, data: data('A') })
  assert.equal((await fetch(`${base}/api/state`, { method: 'PUT', headers: { 'content-type': 'text/plain' }, body })).status, 415)
  assert.equal((await fetch(`${base}/api/docs/patchbay`, { method: 'PUT', body: json({ baseVersion: 0, data: {} }) })).status, 415)
  assert.equal((await (await fetch(`${base}/api/state`)).json()).version, 0)
  assert.equal((await fetch(`${base}/api/state`, { method: 'PUT', headers: { 'content-type': 'application/json; charset=utf-8' }, body })).status, 200)
}))

test('writes from another site are refused; same-origin pages and no-Origin clients are not', () => withServer(async (base) => {
  const headers = (origin) => ({ 'content-type': 'application/json', ...(origin && { origin }) })
  const save = (v, origin) => request(base, { method: 'PUT', path: '/api/state', headers: headers(origin), body: json({ baseVersion: v, data: data('A') }) })
  assert.equal((await save(0, 'http://evil.example')).status, 403)
  assert.equal((await save(0, 'null')).status, 403)
  assert.equal((await request(base, { method: 'POST', path: '/api/covers', headers: headers('https://evil.example'), body: json({ url: 'x' }) })).status, 403)
  assert.equal((await save(0, base)).status, 200)
  assert.equal((await save(1)).status, 200)
  // reads aren't writes: the Host check is what guards them
  assert.equal((await request(base, { path: '/api/state', headers: { origin: 'http://evil.example' } })).status, 200)
}))

test('a JSON body over the limit (2 MB by default) gets a 413', () => withServer(async (base) => {
  const r = await put(base, { baseVersion: 0, data: data('x'.repeat(2 * 1024 * 1024)) })
  assert.equal(r.status, 413)
  assert.equal((await (await fetch(`${base}/api/state`)).json()).version, 0)
}))

test('a client that hangs up mid-upload doesn’t leave the request hanging', async () => {
  let finished
  const done = new Promise((r) => { finished = r })
  await withServer(async (base) => {
    const socket = net.connect(Number(new URL(base).port), '127.0.0.1')
    await new Promise((r) => socket.on('connect', r))
    socket.write('PUT /api/state HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"baseVersion":0')
    setTimeout(() => socket.destroy(), 50)
    await Promise.race([done, new Promise((_, no) => setTimeout(() => no(new Error('request never settled')), 2000).unref())])
  }, { wrap: (h) => async (req, res) => { await h(req, res); finished() } })
})

test('a malformed %-escape in the path is a 400, with the page headers', () => withServer(async (base) => {
  const r = await request(base, { path: '/%E0%A4%A' })
  assert.equal(r.status, 400)
  assert.equal(r.headers['x-frame-options'], 'DENY')
  assert.equal(r.headers['content-security-policy'], "frame-ancestors 'none'")
  assert.equal(r.headers['x-content-type-options'], 'nosniff')
}))

// ---------- storage limits ----------

test('history is capped by total size as well as count, always keeping the newest', async () => {
  const size = json(data('A')).length
  await withServer(async (base) => {
    for (let v = 0; v < 5; v++) await put(base, { baseVersion: v, data: data('A') })
    assert.deepEqual((await (await fetch(`${base}/api/history`)).json()).map((h) => h.version), [5, 4])
  }, { storeOptions: { historyMaxBytes: size * 2.5 } })
  await withServer(async (base) => {
    for (let v = 0; v < 3; v++) await put(base, { baseVersion: v, data: data('A') })
    assert.deepEqual((await (await fetch(`${base}/api/history`)).json()).map((h) => h.version), [3])
  }, { storeOptions: { historyMaxBytes: 1 } })
})

test('unused images are deleted once a day old; recent and referenced ones stay', () => {
  const db = openDb(':memory:')
  const store = makeStore(db)
  const png = Buffer.from('89504e47', 'hex')
  const [current, inHistory, otherTool, orphanOld, orphanNew] = Array.from({ length: 5 }, () => store.addImage('image/png', png))
  const age = (id, hours) => db.prepare('UPDATE images SET created_at = ? WHERE id = ?').run(new Date(Date.now() - hours * 3600e3).toISOString(), id)
  for (const id of [current, inHistory, otherTool, orphanOld]) age(id, 48)
  age(orphanNew, 2)

  const withArt = (id) => ({ ...data('A'), projects: [{ ...data('A').projects[0], artwork: `/api/images/${id}` }] })
  store.save(0, json(withArt(inHistory)), null)
  store.save(1, json(withArt(current)), null)
  store.saveDoc('patchbay', 0, json({ cover: `/api/images/${otherTool}` }))

  assert.equal(store.gcImages(), 1)
  assert.equal(store.image(orphanOld), undefined)
  for (const id of [current, inHistory, otherTool, orphanNew]) assert.ok(store.image(id), id)
})
