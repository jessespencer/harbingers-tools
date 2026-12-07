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

export type SyncStatus = 'connecting' | 'synced' | 'saving' | 'offline' | 'conflict' | 'local'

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
}

export const useSync = create<SyncState>(() => ({ status: 'connecting', lastSyncedAt: null, dirty: false, conflict: null }))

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
  useSync.setState({ status: 'synced', conflict: null })
  if (migrated) schedulePush()
}

function schedulePush(delay = 700) {
  clearTimeout(pushTimer)
  pushTimer = setTimeout(push, delay)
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
      const s: ServerState = await r.json()
      if (s.data && sameData(current(s.data).data, data)) {
        saveMeta({ version: s.version, dirty: changeCount !== startedAt, lastSyncedAt: s.updatedAt })
        useSync.setState({ status: 'synced' })
      } else if (s.data) {
        useSync.setState({ status: 'conflict', conflict: { serverVersion: s.version, serverUpdatedAt: s.updatedAt, serverData: s.data } })
      }
      return
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const s: ServerState = await r.json()
    saveMeta({ version: s.version, dirty: changeCount !== startedAt, lastSyncedAt: s.updatedAt })
    useSync.setState({ status: 'synced' })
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
  if (s.version === 0) { saveMeta({ dirty: true }); schedulePush(0); return }

  if (s.unchanged || s.version === meta.version) {
    // saved data was migrated on load and the server is where we left it: write it back
    if (takeMigratedOnLoad()) saveMeta({ dirty: true })
    if (meta.dirty) schedulePush(0)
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
    saveMeta({ dirty: true })
    if (useSync.getState().status !== 'conflict') schedulePush()
  })

  void pull()
  // other devices' edits: poll while visible, and right away on focus / reconnect
  setInterval(() => { if (document.visibilityState === 'visible') void pull() }, 10_000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void pull() })
  window.addEventListener('online', () => void pull())
}
