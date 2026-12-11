import { create } from 'zustand'
import { nanoid } from 'nanoid'
import { useStore, selectData, hadSavedData, takeMigratedOnLoad } from './store'
import type { AppData } from './data'
import { migrateProjects } from './migrate'

/**
 * Sync with the self-hosted server (server/index.mjs).
 *
 * The browser keeps its own copy (localStorage), so the app works with no
 * server or with flaky studio Wi-Fi. When the server is reachable, changes are
 * pushed a moment after you make them, and changes from another device are
 * pulled every few seconds and when the window regains focus.
 *
 * Each save names the server version it started from. If another device saved
 * in between, the server refuses (409) and we ask which copy to keep, rather
 * than silently overwriting one of them.
 */

export type SyncStatus = 'connecting' | 'synced' | 'saving' | 'offline' | 'error' | 'conflict' | 'local'

/** False in the public browser-only build (`VITE_SYNC=off`): no server, localStorage only. */
export const SYNC_ON = import.meta.env.VITE_SYNC !== 'off'

interface Conflict {
  serverVersion: number
  serverUpdatedAt: string | null
  serverData: AppData
}

interface SyncState {
  status: SyncStatus
  lastSyncedAt: string | null
  /** Local changes not yet on the server. */
  dirty: boolean
  conflict: Conflict | null
  /** Short human message when status is 'error' (the server refused a save). */
  errorMessage: string | null
}

export const useSync = create<SyncState>(() => ({ status: 'connecting', lastSyncedAt: null, dirty: false, conflict: null, errorMessage: null }))

// ---------- persisted sync metadata ----------

const META_KEY = 'punch-list-sync'
interface Meta { version: number; dirty: boolean; clientId: string; lastSyncedAt: string | null }

function loadMeta(): Meta {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) ?? '')
    if (typeof m.version === 'number') return { version: m.version, dirty: !!m.dirty, clientId: m.clientId || nanoid(8), lastSyncedAt: m.lastSyncedAt ?? null }
  } catch { /* first run */ }
  return { version: 0, dirty: false, clientId: nanoid(8), lastSyncedAt: null }
}
let meta = loadMeta()
function saveMeta(patch: Partial<Meta>) {
  meta = { ...meta, ...patch }
  localStorage.setItem(META_KEY, JSON.stringify(meta))
  useSync.setState({ dirty: meta.dirty, lastSyncedAt: meta.lastSyncedAt })
}

// ---------- server calls ----------

type ServerState = { version: number; updatedAt: string | null; data?: AppData | null; unchanged?: boolean }

async function getState(known?: number): Promise<ServerState | null> {
  try {
    const r = await fetch(`/api/state${known ? `?known=${known}` : ''}`, { cache: 'no-store' })
    if (!r.ok) return null
    const json = await r.json()
    return typeof json?.version === 'number' ? json : null
  } catch {
    return null
  }
}

// ---------- engine ----------

let applyingRemote = false
let changeCount = 0
let pushing = false
let pushTimer: ReturnType<typeof setTimeout> | undefined
/** The server refused the last save (4xx): don't retry on a timer, wait for a change or focus. */
let rejected = false

const sameData = (a: AppData, b: AppData) => JSON.stringify(a) === JSON.stringify(b)

/** The server's copy as this version of the app reads it (older saves get migrated). */
function current(data: AppData): { data: AppData; migrated: boolean } {
  const m = migrateProjects(data.projects)
  return { data: m.changed ? { ...data, projects: m.projects } : data, migrated: m.changed }
}

function applyRemote(raw: AppData, version: number, updatedAt: string | null) {
  const { data, migrated } = current(raw)
  applyingRemote = true
  useStore.getState().replaceData(data)
  applyingRemote = false
  // an older save was migrated on the way in: write the new shape back
  saveMeta({ version, dirty: migrated, lastSyncedAt: updatedAt ?? new Date().toISOString() })
  useSync.setState({ status: 'synced', conflict: null, errorMessage: null })
  if (migrated) schedulePush()
}

function schedulePush(delay = 700) {
  clearTimeout(pushTimer)
  pushTimer = setTimeout(push, delay)
}

function rejectWith(message: string) {
  rejected = true
  useSync.setState({ status: 'error', errorMessage: message })
}

async function push() {
  if (pushing) { schedulePush(); return }
  if (useSync.getState().conflict) return
  pushing = true
  const startedAt = changeCount
  const data = selectData(useStore.getState())
  useSync.setState({ status: 'saving' })
  try {
    const r = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baseVersion: meta.version, data, clientId: meta.clientId }),
    })
    if (r.status === 409) {
      const s: ServerState = await r.json().catch(() => ({ version: 0, updatedAt: null, data: null }))
      if (!s.data) {
        // the server has no document (it was reset): re-seed it from this device
        if (meta.version !== 0 || s.version !== 0) { saveMeta({ version: 0, dirty: true }); schedulePush(0) }
        else rejectWith('The sync server reported a conflict but has no data to compare (409)')
      } else if (sameData(current(s.data).data, data)) {
        saveMeta({ version: s.version, dirty: changeCount !== startedAt, lastSyncedAt: s.updatedAt })
        useSync.setState({ status: 'synced', errorMessage: null })
      } else {
        useSync.setState({ status: 'conflict', conflict: { serverVersion: s.version, serverUpdatedAt: s.updatedAt, serverData: s.data } })
      }
      return
    }
    if (r.status >= 400 && r.status < 500) {
      // the server understood and refused: retrying the same save won't help
      let message = ''
      try { const j = await r.json(); if (typeof j?.error === 'string') message = j.error.slice(0, 160) } catch { /* no JSON body */ }
      rejectWith(message || `The sync server rejected this save (${r.status})`)
      return
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const s: ServerState = await r.json()
    rejected = false
    saveMeta({ version: s.version, dirty: changeCount !== startedAt, lastSyncedAt: s.updatedAt })
    useSync.setState({ status: 'synced', errorMessage: null })
    if (meta.dirty) schedulePush(200) // more changes came in while saving
  } catch {
    useSync.setState({ status: 'offline' })
  } finally {
    pushing = false
  }
}

/** Check the server for changes from other devices. */
export async function pull() {
  if (useSync.getState().conflict || pushing) return
  const s = await getState(meta.version || undefined)
  if (!s) { useSync.setState({ status: 'offline' }); return }

  // empty server: this device seeds it
  // (also after a server reset: we remember a version it no longer has, so start over from 0)
  if (s.version === 0) {
    saveMeta({ version: 0, dirty: true })
    if (!rejected) schedulePush(0)
    return
  }

  if (s.unchanged || s.version === meta.version) {
    // saved data was migrated on load and the server is where we left it: write it back
    if (takeMigratedOnLoad()) saveMeta({ dirty: true })
    if (meta.dirty) { if (!rejected) schedulePush(0) }
    else useSync.setState({ status: 'synced' })
    return
  }
  const local = selectData(useStore.getState())
  if (!s.data) { useSync.setState({ status: 'offline' }); return }

  // the server moved on since we last synced
  // A device that has never synced but already had saved data may hold the
  // only copy of real work; a brand-new device just has the sample projects.
  const unsyncedWork = meta.version === 0 && hadSavedData
  const server = current(s.data)
  if (sameData(server.data, local)) {
    saveMeta({ version: s.version, dirty: server.migrated, lastSyncedAt: s.updatedAt })
    useSync.setState({ status: 'synced' })
    if (server.migrated) schedulePush()
  } else if (meta.dirty || unsyncedWork) {
    // both sides have something the other doesn't: let the user pick
    useSync.setState({ status: 'conflict', conflict: { serverVersion: s.version, serverUpdatedAt: s.updatedAt, serverData: s.data } })
  } else {
    applyRemote(s.data, s.version, s.updatedAt)
  }
}

/** Resolve a conflict by taking the server's copy. */
export function takeServerCopy() {
  const c = useSync.getState().conflict
  if (c) applyRemote(c.serverData, c.serverVersion, c.serverUpdatedAt)
}

/** Resolve a conflict by overwriting the server with this device's copy. */
export function keepThisDevice() {
  const c = useSync.getState().conflict
  if (!c) return
  saveMeta({ version: c.serverVersion, dirty: true })
  useSync.setState({ conflict: null })
  schedulePush(0)
}

let started = false
export function startSync() {
  if (started) return
  started = true
  if (!SYNC_ON) { useSync.setState({ status: 'local' }); return }
  useSync.setState({ dirty: meta.dirty, lastSyncedAt: meta.lastSyncedAt })

  // local edits: mark unsynced and push shortly
  useStore.subscribe((s, prev) => {
    if (applyingRemote) return
    if (s.projects === prev.projects && s.settings.inProgressWeight === prev.settings.inProgressWeight) return
    changeCount++
    rejected = false
    saveMeta({ dirty: true })
    if (useSync.getState().status !== 'conflict') schedulePush()
  })

  void pull()
  // other devices' edits: poll while visible, and right away on focus / reconnect.
  // Focus and reconnect also retry a save the server refused; the poll doesn't.
  const retryNow = () => { rejected = false; void pull() }
  setInterval(() => { if (document.visibilityState === 'visible') void pull() }, 10_000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') retryNow() })
  window.addEventListener('online', retryNow)
}
