// Punch List server: syncs its data to one SQLite file, and serves every
// Harbingers tool in this monorepo: apps/<tool>/dist at /<tool>/ (Punch List at
// /punch-list/) and the home page (apps/home/dist) at /, so one process on one
// port runs them all. Same shape as Zero's self-hosting: better-sqlite3 in WAL mode,
// the DB path from an env var, .env.local for config, pm2 to keep it running.
//
// No login, by design: keep it on your own machine, home network or tailnet.
// See docs/INSTALL.md.

import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import net from 'node:net'
import Database from 'better-sqlite3'
import { fetchCover, CoverError } from './covers.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
loadEnvFile(path.join(ROOT, '.env.local'))

const DB_PATH = expandHome(process.env.PUNCH_DB_PATH || path.join(ROOT, 'data', 'punch-list.db'))
const PORT = Number(process.env.PUNCH_PORT || 4050)
const HOST = process.env.PUNCH_HOST || '0.0.0.0'
// every tool (apps/<tool>/dist), each built with Vite's base set to /<tool>/
const APPS = path.resolve(ROOT, '..')
// the home page at /: a card for each tool
const HOME = 'home'
const HOME_DIST = path.join(APPS, HOME, 'dist')
const HISTORY_KEEP = Number(process.env.PUNCH_HISTORY_KEEP || 500)
const MB = 1024 * 1024
const HISTORY_MAX_BYTES = Number(process.env.PUNCH_HISTORY_MAX_MB || 50) * MB
// the seed boards are ~50 KB of JSON; uploaded artwork is stored as /api/images URLs, not inline
const MAX_BODY = Number(process.env.PUNCH_MAX_BODY_MB || 2) * MB
const MAX_IMAGE = 5 * 1024 * 1024
// raster only: an uploaded SVG could carry script
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
// an image nothing points at is deleted, but only once it's this old: the
// client uploads first and saves the board that uses it a moment later
const IMAGE_GRACE_MS = 24 * 60 * 60 * 1000
const GC_EVERY_MS = 60 * 60 * 1000
const ALLOWED_HOSTS = parseAllowedHosts(process.env.PUNCH_ALLOWED_HOSTS)

// ---------- database ----------

export function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  migrate(db)
  return db
}

/** Schema migrations, tracked with SQLite's user_version. */
function migrate(db) {
  const steps = [
    // v1: the whole app state as one JSON document, plus every saved version.
    `CREATE TABLE state (
       id         INTEGER PRIMARY KEY CHECK (id = 1),
       version    INTEGER NOT NULL,
       data       TEXT    NOT NULL,
       updated_at TEXT    NOT NULL,
       client_id  TEXT
     );
     CREATE TABLE history (
       version    INTEGER PRIMARY KEY,
       data       TEXT    NOT NULL,
       saved_at   TEXT    NOT NULL,
       client_id  TEXT
     );`,
    // v2: project artwork, stored here so the one SQLite file (and its backups) holds everything.
    `CREATE TABLE images (
       id         TEXT    PRIMARY KEY,
       mime       TEXT    NOT NULL,
       bytes      BLOB    NOT NULL,
       created_at TEXT    NOT NULL
     );`,
    // v3: one JSON document per other tool (Patchbay's rack, …), so every browser on the server sees the same thing.
    `CREATE TABLE docs (
       tool       TEXT    PRIMARY KEY,
       version    INTEGER NOT NULL,
       data       TEXT    NOT NULL,
       updated_at TEXT    NOT NULL
     );`,
    // v4: each history row's size, so pruning by total size doesn't read every document.
    `ALTER TABLE history ADD COLUMN bytes INTEGER NOT NULL DEFAULT 0;
     UPDATE history SET bytes = length(CAST(data AS BLOB));
     CREATE INDEX history_bytes ON history (version, bytes);`,
  ]
  const current = db.pragma('user_version', { simple: true })
  for (let v = current; v < steps.length; v++) {
    db.transaction(() => {
      db.exec(steps[v])
      db.pragma(`user_version = ${v + 1}`)
    })()
  }
}

export function makeStore(db, { historyKeep = HISTORY_KEEP, historyMaxBytes = HISTORY_MAX_BYTES } = {}) {
  const getRow = db.prepare('SELECT version, data, updated_at AS updatedAt FROM state WHERE id = 1')
  const upsert = db.prepare(`INSERT INTO state (id, version, data, updated_at, client_id) VALUES (1, @version, @data, @at, @clientId)
    ON CONFLICT(id) DO UPDATE SET version = @version, data = @data, updated_at = @at, client_id = @clientId`)
  const addHistory = db.prepare('INSERT INTO history (version, data, saved_at, client_id, bytes) VALUES (@version, @data, @at, @clientId, @bytes)')
  const prune = db.prepare('DELETE FROM history WHERE version <= ?')
  // the newest version whose running total (newest first) is over the cap: it and everything older goes
  const pruneBytes = db.prepare(`DELETE FROM history WHERE version <= (
    SELECT version FROM (SELECT version, sum(bytes) OVER (ORDER BY version DESC) AS total FROM history)
    WHERE total > @max AND version < @version ORDER BY version DESC LIMIT 1)`)
  const listHistory = db.prepare('SELECT version, saved_at AS savedAt, length(data) AS bytes, client_id AS clientId FROM history ORDER BY version DESC LIMIT ?')
  const getHistory = db.prepare('SELECT version, saved_at AS savedAt, data FROM history WHERE version = ?')
  const putImage = db.prepare('INSERT INTO images (id, mime, bytes, created_at) VALUES (?, ?, ?, ?)')
  const getImage = db.prepare('SELECT mime, bytes FROM images WHERE id = ?')
  const getDoc = db.prepare('SELECT version, data, updated_at AS updatedAt FROM docs WHERE tool = ?')
  const putDoc = db.prepare(`INSERT INTO docs (tool, version, data, updated_at) VALUES (@tool, @version, @data, @at)
    ON CONFLICT(tool) DO UPDATE SET version = @version, data = @data, updated_at = @at`)
  const allDocs = db.prepare('SELECT data FROM state UNION ALL SELECT data FROM docs UNION ALL SELECT data FROM history').pluck()
  const oldImages = db.prepare('SELECT id FROM images WHERE created_at < ?').pluck()
  const deleteImage = db.prepare('DELETE FROM images WHERE id = ?')

  /**
   * Delete artwork nothing refers to any more: not the current board, another
   * tool's doc, or any saved version (so restoring one still has its covers).
   * One pass over every document collects the image URLs in use; at a few
   * hundred versions that's cheaper than searching history once per image.
   */
  const gcImages = db.transaction((now = Date.now()) => {
    const used = new Set()
    for (const data of allDocs.iterate()) {
      for (const m of data.matchAll(/\/api\/images\/([0-9a-f-]{36})/g)) used.add(m[1])
    }
    let deleted = 0
    for (const id of oldImages.all(new Date(now - IMAGE_GRACE_MS).toISOString())) {
      if (!used.has(id)) deleted += deleteImage.run(id).changes
    }
    return deleted
  })
  let lastGc = Date.now()

  return {
    get() {
      const row = getRow.get()
      return row ? { version: row.version, updatedAt: row.updatedAt, data: row.data } : { version: 0, updatedAt: null, data: null }
    },
    /** Save only if the client started from the current version; otherwise report the conflict. */
    save: db.transaction((baseVersion, dataJson, clientId) => {
      const cur = getRow.get()
      const curVersion = cur?.version ?? 0
      if (baseVersion !== curVersion) {
        return { ok: false, version: curVersion, updatedAt: cur?.updatedAt ?? null, data: cur?.data ?? null }
      }
      const version = curVersion + 1
      const at = new Date().toISOString()
      const row = { version, data: dataJson, at, clientId: clientId ?? null, bytes: Buffer.byteLength(dataJson) }
      upsert.run(row)
      addHistory.run(row)
      // keep the last historyKeep saves, and no more than historyMaxBytes of them (always the newest)
      prune.run(version - historyKeep)
      pruneBytes.run({ max: historyMaxBytes, version })
      return { ok: true, version, updatedAt: at }
    }),
    history: (limit = 50) => listHistory.all(limit),
    addImage(mime, bytes) {
      const id = crypto.randomUUID()
      putImage.run(id, mime, bytes, new Date().toISOString())
      return id
    },
    image: (id) => getImage.get(id),
    historyAt: (version) => getHistory.get(version),
    doc: (tool) => getDoc.get(tool) ?? { version: 0, updatedAt: null, data: null },
    /** Same rule as save(): only from the current version. */
    saveDoc: db.transaction((tool, baseVersion, dataJson) => {
      const cur = getDoc.get(tool)
      const curVersion = cur?.version ?? 0
      if (baseVersion !== curVersion) return { ok: false, version: curVersion, updatedAt: cur?.updatedAt ?? null, data: cur?.data ?? null }
      const at = new Date().toISOString()
      putDoc.run({ tool, version: curVersion + 1, data: dataJson, at })
      return { ok: true, version: curVersion + 1, updatedAt: at }
    }),
    gcImages,
    /** After a save: collect unused images, at most once an hour. */
    maybeGc() {
      if (Date.now() - lastGc < GC_EVERY_MS) return
      lastGc = Date.now()
      gcImages()
    },
  }
}

// ---------- http ----------

function send(res, status, body, headers = {}) {
  const json = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers })
  res.end(json)
}

function readBody(req, limit = MAX_BODY, raw = false) {
  return new Promise((resolve, reject) => {
    let size = 0
    let chunks = []
    // over the limit: stop keeping it, but drain the rest so the client gets the 413
    const refuse = () => { chunks = null; reject(Object.assign(new Error('Body too large'), { status: 413 })) }
    if (Number(req.headers['content-length']) > limit) refuse()
    req.on('data', (c) => {
      if (!chunks) return
      size += c.length
      if (size > limit) return refuse()
      chunks.push(c)
    })
    req.on('end', () => { if (chunks) { const b = Buffer.concat(chunks); resolve(raw ? b : b.toString('utf8')) } })
    // the client hung up mid-upload (after 'end' this does nothing: the promise is settled)
    req.on('close', () => reject(new Error('Request aborted')))
    req.on('error', reject)
  })
}

/** JSON bodies must say so: a form or a no-cors fetch from another website can only send text/plain and the like. */
function isJson(req) {
  return (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() === 'application/json'
}
const notJson = (res) => send(res, 415, { error: 'Send JSON (content-type: application/json)' })

/** A light check that the payload is app data, so a bad client can't store junk. */
function looksLikeAppData(d) {
  return d && typeof d === 'object' && Array.isArray(d.projects) && typeof d.inProgressWeight === 'number'
    && d.projects.every((p) => p && typeof p.id === 'string' && Array.isArray(p.songs) && Array.isArray(p.columns) && p.cells && typeof p.cells === 'object')
}

export function makeApi(store, { fetch: fetchImpl = fetch } = {}) {
  return async function api(req, res, url) {
    if (url.pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, version: store.get().version })
    }

    if (url.pathname === '/api/state' && req.method === 'GET') {
      const cur = store.get()
      // cheap polling: the client says which version it has
      if (url.searchParams.get('known') === String(cur.version)) {
        return send(res, 200, { version: cur.version, updatedAt: cur.updatedAt, unchanged: true })
      }
      return send(res, 200, `{"version":${cur.version},"updatedAt":${JSON.stringify(cur.updatedAt)},"data":${cur.data ?? 'null'}}`)
    }

    if (url.pathname === '/api/state' && req.method === 'PUT') {
      if (!isJson(req)) return notJson(res)
      let body
      try {
        body = JSON.parse(await readBody(req))
      } catch (e) {
        return send(res, e.status ?? 400, { error: e.status === 413 ? 'Too large' : 'Invalid JSON' })
      }
      if (!Number.isInteger(body?.baseVersion) || !looksLikeAppData(body.data)) {
        return send(res, 400, { error: 'Expected { baseVersion, data: { projects, inProgressWeight } }' })
      }
      const r = store.save(body.baseVersion, JSON.stringify(body.data), typeof body.clientId === 'string' ? body.clientId : null)
      if (!r.ok) {
        // someone else saved first: hand back what's there so the client can decide
        return send(res, 409, `{"error":"conflict","version":${r.version},"updatedAt":${JSON.stringify(r.updatedAt)},"data":${r.data ?? 'null'}}`)
      }
      store.maybeGc()
      return send(res, 200, { version: r.version, updatedAt: r.updatedAt })
    }

    // artwork: upload raw image bytes, get back a URL to store on the project
    if (url.pathname === '/api/images' && req.method === 'POST') {
      const mime = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase()
      if (!IMAGE_TYPES.has(mime)) return send(res, 415, { error: 'Use a JPEG, PNG or WebP image' })
      let bytes
      try {
        bytes = await readBody(req, MAX_IMAGE, true)
      } catch (e) {
        return send(res, e.status ?? 400, { error: e.status === 413 ? 'Image too large (5 MB max)' : 'Upload failed' })
      }
      if (!bytes.length) return send(res, 400, { error: 'Empty image' })
      const id = store.addImage(mime, bytes)
      return send(res, 201, { id, url: `/api/images/${id}` })
    }
    // artwork from a release link: the server fetches the cover and stores it like an upload
    if (url.pathname === '/api/covers' && req.method === 'POST') {
      if (!isJson(req)) return notJson(res)
      let link
      try {
        link = JSON.parse(await readBody(req, 4096))?.url
      } catch {
        return send(res, 400, { error: 'Expected { url }' })
      }
      if (typeof link !== 'string') return send(res, 400, { error: 'Expected { url }' })
      try {
        const { mime, bytes } = await fetchCover(link, fetchImpl)
        const id = store.addImage(mime, bytes)
        return send(res, 201, { id, url: `/api/images/${id}` })
      } catch (e) {
        if (e instanceof CoverError) return send(res, e.status, { error: e.message })
        return send(res, 502, { error: e?.name === 'TimeoutError' ? 'The site took too long to answer' : 'Couldn’t reach that site' })
      }
    }
    const im = url.pathname.match(/^\/api\/images\/([0-9a-f-]{36})$/)
    if (im && req.method === 'GET') {
      const img = store.image(im[1])
      if (!img) return send(res, 404, { error: 'Not found' })
      // ids are never reused, so the bytes behind a URL never change
      res.writeHead(200, { 'content-type': img.mime, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' })
      return res.end(img.bytes)
    }

    // other tools' data: one JSON document each (GET ?known=<version> polls cheaply)
    const dm = url.pathname.match(/^\/api\/docs\/([a-z0-9-]{1,40})$/)
    if (dm && req.method === 'GET') {
      const cur = store.doc(dm[1])
      if (url.searchParams.get('known') === String(cur.version)) {
        return send(res, 200, { version: cur.version, updatedAt: cur.updatedAt, unchanged: true })
      }
      return send(res, 200, `{"version":${cur.version},"updatedAt":${JSON.stringify(cur.updatedAt)},"data":${cur.data ?? 'null'}}`)
    }
    if (dm && req.method === 'PUT') {
      if (!isJson(req)) return notJson(res)
      let body
      try {
        body = JSON.parse(await readBody(req))
      } catch (e) {
        return send(res, e.status ?? 400, { error: e.status === 413 ? 'Too large' : 'Invalid JSON' })
      }
      if (!Number.isInteger(body?.baseVersion) || !body.data || typeof body.data !== 'object') {
        return send(res, 400, { error: 'Expected { baseVersion, data: {…} }' })
      }
      const r = store.saveDoc(dm[1], body.baseVersion, JSON.stringify(body.data))
      if (!r.ok) return send(res, 409, `{"error":"conflict","version":${r.version},"updatedAt":${JSON.stringify(r.updatedAt)},"data":${r.data ?? 'null'}}`)
      store.maybeGc()
      return send(res, 200, { version: r.version, updatedAt: r.updatedAt })
    }

    // recovery: list saved versions, or fetch one
    if (url.pathname === '/api/history' && req.method === 'GET') {
      return send(res, 200, store.history(Math.min(Number(url.searchParams.get('limit')) || 50, 500)))
    }
    const m = url.pathname.match(/^\/api\/history\/(\d+)$/)
    if (m && req.method === 'GET') {
      const h = store.historyAt(Number(m[1]))
      return h ? send(res, 200, `{"version":${h.version},"savedAt":${JSON.stringify(h.savedAt)},"data":${h.data}}`) : send(res, 404, { error: 'Not found' })
    }

    return send(res, 404, { error: 'Not found' })
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}

// pages can't be framed by another site (clickjacking), and nothing gets sniffed into a script
const PAGE_HEADERS = { 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'", 'x-content-type-options': 'nosniff' }

function sendText(res, status, text) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...PAGE_HEADERS })
  res.end(text)
}

/** The built dist/ of a tool in the monorepo, or null if there's no such built tool. */
function toolDist(name) {
  if (!/^[a-z0-9-]+$/.test(name) || name === HOME) return null
  const dist = path.join(APPS, name, 'dist')
  return fs.existsSync(path.join(dist, 'index.html')) ? dist : null
}

function serveStatic(req, res, url) {
  let pathname
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    return sendText(res, 400, 'Bad URL')
  }
  const [, first, rest] = pathname.match(/^\/([^/]+)(\/.*)?$/) ?? []
  const other = first ? toolDist(first) : null
  if (other) {
    // /patchbay -> /patchbay/, so the tool's relative URLs resolve
    if (rest === undefined) {
      res.writeHead(301, { location: `/${first}/${url.search}` })
      return res.end()
    }
    return sendFile(res, other, rest)
  }
  // Punch List lived at / before the home page: its old seed artwork paths still point there
  if (pathname.startsWith('/seed/') && toolDist('punch-list')) {
    res.writeHead(301, { location: `/punch-list${pathname}` })
    return res.end()
  }
  if (!fs.existsSync(path.join(HOME_DIST, 'index.html'))) {
    return sendText(res, 503, 'The tools haven’t been built yet. Run `npm run build`, then restart the server.')
  }
  sendFile(res, HOME_DIST, pathname)
}

/** A file from one tool's dist/; anything that isn't a file gets that tool's index.html. */
function sendFile(res, dist, rel) {
  let file = path.join(dist, rel)
  // stay inside dist/, and fall back to the app for anything that isn't a file
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html')
    rel = '/index.html'
  }
  const immutable = rel.startsWith('/assets/') // Vite hashes these filenames
  const stream = fs.createReadStream(file)
  stream.on('open', () => {
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...PAGE_HEADERS,
    })
    stream.pipe(res)
  })
  // e.g. a deploy replaced dist/ between the check above and the read: answer, don't crash
  stream.on('error', (e) => {
    if (res.headersSent) return res.destroy()
    sendText(res, e.code === 'ENOENT' ? 404 : 500, e.code === 'ENOENT' ? 'Not found' : 'Server error')
  })
}

// ---------- who may talk to it ----------

/*
 * DNS rebinding: a website can point a name it controls at your server's
 * address, and its pages then talk to the server as if they were same-origin.
 * The browser still sends that name as Host, so only answer to names a website
 * can't rebind: IP literals, localhost, short LAN / MagicDNS names (no dot),
 * mDNS (.local), Tailscale (.ts.net), and whatever PUNCH_ALLOWED_HOSTS lists.
 */
const HOST_SUFFIXES = ['.localhost', '.local', '.ts.net']

/** PUNCH_ALLOWED_HOSTS="punch.example.com, .home.example.org" → ['punch.example.com', '.home.example.org'] */
export function parseAllowedHosts(list = '') {
  return list.split(',').map((h) => h.trim().toLowerCase().replace(/:\d+$/, '')).filter(Boolean)
}

/** True if a Host header names this server in a way DNS rebinding can't fake. The port doesn't matter. */
export function hostAllowed(hostHeader, extra = ALLOWED_HOSTS) {
  const m = (hostHeader ?? '').toLowerCase().match(/^(?:\[([0-9a-f:.]+)\]|([^:[\]]+))(?::\d*)?$/)
  if (!m) return false
  if (m[1]) return net.isIPv6(m[1])
  const name = m[2]
  if (net.isIPv4(name) || /^[a-z0-9-]+$/.test(name)) return true // an IP, localhost, or a short name like `pi`
  if (HOST_SUFFIXES.some((s) => name.endsWith(s))) return true
  // `.example.com` in the list means example.com and every name under it
  return extra.some((h) => (h.startsWith('.') ? name === h.slice(1) || name.endsWith(h) : name === h))
}

const WRITES = new Set(['POST', 'PUT', 'DELETE', 'PATCH'])

/** A write from a browser must come from a page on this server. No Origin at all (curl, scripts) is fine. */
function sameOrigin(req) {
  const origin = req.headers.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === req.headers.host.toLowerCase()
  } catch {
    return false // Origin: null, or junk
  }
}

/** The whole server: check who's asking, then the API or the built apps. */
export function makeHandler(api, { allowedHosts = ALLOWED_HOSTS, log = console.warn } = {}) {
  const refused = new Set()
  return async function handle(req, res) {
    const host = req.headers.host
    if (!hostAllowed(host, allowedHosts)) {
      // one line per name, not per request (and only so many names)
      if (refused.size < 100 && !refused.has(host)) {
        refused.add(host)
        log(`[punch-list] refusing requests for host ${JSON.stringify(host ?? '(none)')}; if that's how you reach the server, add it to PUNCH_ALLOWED_HOSTS`)
      }
      return sendText(res, 421, 'This server doesn’t answer to that name. If it’s how you reach it, add it to PUNCH_ALLOWED_HOSTS in .env.local and restart the server.\n')
    }
    if (WRITES.has(req.method) && !sameOrigin(req)) return send(res, 403, { error: 'Cross-site request refused' })
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (url.pathname.startsWith('/api/')) return await api(req, res, url)
      if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, url)
      send(res, 405, { error: 'Method not allowed' })
    } catch (e) {
      if (e?.code === 'ERR_INVALID_URL') return send(res, 400, { error: 'Bad URL' })
      console.error('[punch-list]', e)
      if (!res.headersSent) send(res, 500, { error: 'Server error' })
    }
  }
}

// ---------- boot ----------

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!m || line.trim().startsWith('#')) continue
    if (process.env[m[1]]) continue // a real environment variable wins, as in Zero
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

function expandHome(p) {
  return p.startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = openDb(DB_PATH)
  const store = makeStore(db)
  const swept = store.gcImages()
  if (swept) console.log(`[punch-list] deleted ${swept} unused image${swept === 1 ? '' : 's'}`)
  const server = http.createServer(makeHandler(makeApi(store)))
  server.listen(PORT, HOST, () => {
    console.log(`[punch-list] database: ${DB_PATH}`)
    console.log(`[punch-list] listening on http://${HOST}:${PORT}`)
  })
  const stop = () => { server.close(); db.close(); process.exit(0) }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
