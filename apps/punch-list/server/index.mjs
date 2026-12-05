// Punch List server: serves the built app (dist/) and syncs its data to one
// SQLite file. It also hosts the other Harbingers tools in this monorepo:
// apps/<tool>/dist is served at /<tool>/, so one process on one port runs them all. Same shape as Zero's self-hosting: better-sqlite3 in WAL mode,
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
import Database from 'better-sqlite3'
import { fetchCover, CoverError } from './covers.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
loadEnvFile(path.join(ROOT, '.env.local'))

const DB_PATH = expandHome(process.env.PUNCH_DB_PATH || path.join(ROOT, 'data', 'punch-list.db'))
const PORT = Number(process.env.PUNCH_PORT || 4050)
const HOST = process.env.PUNCH_HOST || '0.0.0.0'
const DIST = path.join(ROOT, 'dist')
// sibling tools (apps/<tool>/dist), each built with Vite's base set to /<tool>/
const APPS = path.resolve(ROOT, '..')
const HISTORY_KEEP = Number(process.env.PUNCH_HISTORY_KEEP || 500)
const MAX_BODY = 20 * 1024 * 1024
const MAX_IMAGE = 5 * 1024 * 1024
// raster only: an uploaded SVG could carry script
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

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
  ]
  const current = db.pragma('user_version', { simple: true })
  for (let v = current; v < steps.length; v++) {
    db.transaction(() => {
      db.exec(steps[v])
      db.pragma(`user_version = ${v + 1}`)
    })()
  }
}

export function makeStore(db) {
  const getRow = db.prepare('SELECT version, data, updated_at AS updatedAt FROM state WHERE id = 1')
  const upsert = db.prepare(`INSERT INTO state (id, version, data, updated_at, client_id) VALUES (1, @version, @data, @at, @clientId)
    ON CONFLICT(id) DO UPDATE SET version = @version, data = @data, updated_at = @at, client_id = @clientId`)
  const addHistory = db.prepare('INSERT INTO history (version, data, saved_at, client_id) VALUES (@version, @data, @at, @clientId)')
  const prune = db.prepare('DELETE FROM history WHERE version <= ?')
  const listHistory = db.prepare('SELECT version, saved_at AS savedAt, length(data) AS bytes, client_id AS clientId FROM history ORDER BY version DESC LIMIT ?')
  const getHistory = db.prepare('SELECT version, saved_at AS savedAt, data FROM history WHERE version = ?')
  const putImage = db.prepare('INSERT INTO images (id, mime, bytes, created_at) VALUES (?, ?, ?, ?)')
  const getImage = db.prepare('SELECT mime, bytes FROM images WHERE id = ?')
  const getDoc = db.prepare('SELECT version, data, updated_at AS updatedAt FROM docs WHERE tool = ?')
  const putDoc = db.prepare(`INSERT INTO docs (tool, version, data, updated_at) VALUES (@tool, @version, @data, @at)
    ON CONFLICT(tool) DO UPDATE SET version = @version, data = @data, updated_at = @at`)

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
      const row = { version, data: dataJson, at, clientId: clientId ?? null }
      upsert.run(row)
      addHistory.run(row)
      prune.run(version - HISTORY_KEEP)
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
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => { const b = Buffer.concat(chunks); resolve(raw ? b : b.toString('utf8')) })
    req.on('error', reject)
  })
}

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
  '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}

/** The built dist/ of another tool in the monorepo, or null if there's no such built tool. */
function toolDist(name) {
  if (!/^[a-z0-9-]+$/.test(name) || name === path.basename(ROOT)) return null
  const dist = path.join(APPS, name, 'dist')
  return fs.existsSync(path.join(dist, 'index.html')) ? dist : null
}

function serveStatic(req, res, url) {
  const pathname = decodeURIComponent(url.pathname)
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
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' })
    return res.end('Punch List hasn’t been built yet. Run `npm run build`, then restart the server.')
  }
  sendFile(res, DIST, pathname)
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
  res.writeHead(200, {
    'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  fs.createReadStream(file).pipe(res)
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
  const api = makeApi(makeStore(db))
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url)
      if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, url)
      send(res, 405, { error: 'Method not allowed' })
    } catch (e) {
      console.error('[punch-list]', e)
      if (!res.headersSent) send(res, 500, { error: 'Server error' })
    }
  })
  server.listen(PORT, HOST, () => {
    console.log(`[punch-list] database: ${DB_PATH}`)
    console.log(`[punch-list] listening on http://${HOST}:${PORT}`)
  })
  const stop = () => { server.close(); db.close(); process.exit(0) }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
