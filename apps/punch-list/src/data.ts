import type { CellEvent, Column, Project, ProjectType, Section, Song } from './types'
import { SYNC_ON } from './sync'

/**
 * The part of the app's state that is "your data": what gets backed up,
 * exported, and synced to the server. Per-device preferences (theme, board
 * style) are deliberately left out, so the laptop and iPad can differ.
 */
export interface AppData {
  projects: Project[]
  inProgressWeight: number
}

/** A backup file written by Export and read by Import. */
export interface BackupFile {
  app: 'punch-list'
  schema: 1
  exportedAt: string
  data: AppData
}

export function makeBackup(data: AppData): BackupFile {
  return { app: 'punch-list', schema: 1, exportedAt: new Date().toISOString(), data }
}

/** Download the data as a dated JSON file. */
export function downloadBackup(data: AppData) {
  const blob = new Blob([JSON.stringify(makeBackup(data), null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `punch-list-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x)
const isStr = (x: unknown): x is string => typeof x === 'string'
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const TYPES = new Set<unknown>(['single', 'ep', 'album'])
const STATES = new Set<unknown>(['next', 'progress', 'done', 'na'])

type Checked<T> = { ok: true; value: T } | { ok: false; reason: string }

/**
 * Check one project and fill in what can safely be defaulted. Returns a reason
 * when something the app can't do without is missing or damaged.
 */
function checkProject(x: unknown, i: number, syncOn: boolean): Checked<Project> {
  if (!isObj(x)) return { ok: false, reason: `Project ${i + 1} in the file is damaged.` }
  const name = isStr(x.title) && x.title.trim() ? `“${x.title.trim()}”` : `Project ${i + 1}`
  const bad = (what: string) => ({ ok: false as const, reason: `${name} in the file ${what}.` })
  if (!isStr(x.id) || !x.id) return bad('has no id')
  if (!isStr(x.title)) return bad('has no title')
  if (x.artist !== undefined && !isStr(x.artist)) return bad('has a damaged artist')
  if (!Array.isArray(x.columns)) return bad('has no columns list')
  if (!x.columns.every((c) => isObj(c) && isStr(c.id) && isStr(c.name) && (c.kind === undefined || isStr(c.kind)))) {
    return bad('has a damaged column')
  }
  if (!Array.isArray(x.songs)) return bad('has no songs list')
  if (!x.songs.every((s) => isObj(s) && isStr(s.id) && isStr(s.title))) return bad('has a damaged song')
  if (!isObj(x.cells)) return bad('has no cells')

  const columns = (x.columns as Obj[]).map((c) => ({ ...c, kind: isStr(c.kind) ? c.kind : 'part' }) as Column)
  const songs = (x.songs as Obj[]).map((s) => ({ ...s, locked: s.locked === true, notes: isStr(s.notes) ? s.notes : '' }) as Song)
  // a cell with an unknown state is dropped, so it shows as "next up"
  const cells = Object.fromEntries(Object.entries(x.cells).filter(([, c]) => isObj(c) && STATES.has(c.state))) as Project['cells']
  // older data may lack the events list
  const events = (Array.isArray(x.events) ? x.events : [])
    .filter((e) => isObj(e) && isStr(e.songId) && isStr(e.columnId) && isNum(e.at)) as CellEvent[]

  const p: Project = {
    ...(x as unknown as Project),
    artist: isStr(x.artist) ? x.artist : '',
    type: TYPES.has(x.type) ? (x.type as ProjectType) : 'album',
    accent: isStr(x.accent) ? x.accent : '',
    createdAt: isNum(x.createdAt) ? x.createdAt : Date.now(),
    columns, songs, cells, events,
  }
  if (Array.isArray(x.sections)) p.sections = x.sections.filter((s) => isObj(s) && isStr(s.id) && isStr(s.name) && isStr(s.after)) as Section[]
  else delete p.sections
  if (!isStr(p.releaseUrl)) delete p.releaseUrl
  if (!isStr(p.artwork)) delete p.artwork
  if (!isNum(p.year)) delete p.year
  if (!isNum(p.schema)) delete p.schema
  // the browser-only build has no server, so a server-hosted cover would request /api
  if (!syncOn && p.artwork?.startsWith('/api/images/')) delete p.artwork
  return { ok: true, value: p }
}

/**
 * Check that unknown JSON looks like app data. Returns a reason when it doesn't.
 * `syncOn` defaults to the build's SYNC_ON.
 */
export function validateData(x: unknown, syncOn = SYNC_ON): { ok: true; data: AppData } | { ok: false; reason: string } {
  if (!isObj(x)) return { ok: false, reason: 'Not a Punch List backup.' }
  if (!Array.isArray(x.projects)) return { ok: false, reason: 'The file has no projects list.' }
  const projects: Project[] = []
  for (const [i, raw] of x.projects.entries()) {
    const c = checkProject(raw, i, syncOn)
    if (!c.ok) return c
    projects.push(c.value)
  }
  const w = isNum(x.inProgressWeight) && x.inProgressWeight >= 0 && x.inProgressWeight <= 1 ? x.inProgressWeight : 0.5
  return { ok: true, data: { projects, inProgressWeight: w } }
}

/** Read a backup file chosen by the user. */
export async function readBackupFile(file: File, syncOn = SYNC_ON): Promise<{ ok: true; data: AppData; exportedAt?: string } | { ok: false; reason: string }> {
  let json: unknown
  try {
    json = JSON.parse(await file.text())
  } catch {
    return { ok: false, reason: 'That file isn’t valid JSON.' }
  }
  const b = json as Partial<BackupFile> & { schema?: unknown }
  if (b?.app !== 'punch-list') return { ok: false, reason: 'That isn’t a Punch List backup file.' }
  if (b.schema === undefined) return { ok: false, reason: 'That backup has no version number, so it may be damaged or edited by hand.' }
  if (typeof b.schema === 'number' && b.schema > 1) return { ok: false, reason: `This backup is from a newer version of Punch List (schema ${b.schema}).` }
  if (b.schema !== 1) return { ok: false, reason: `That backup has an unknown version number (${JSON.stringify(b.schema)}).` }
  const v = validateData(b.data, syncOn)
  return v.ok ? { ...v, exportedAt: b.exportedAt } : v
}
