import type { Project } from './types'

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

/** Check that unknown JSON looks like app data. Returns a reason when it doesn't. */
export function validateData(x: unknown): { ok: true; data: AppData } | { ok: false; reason: string } {
  if (!x || typeof x !== 'object') return { ok: false, reason: 'Not a Punch List backup.' }
  const d = x as Partial<AppData>
  if (!Array.isArray(d.projects)) return { ok: false, reason: 'The file has no projects list.' }
  for (const p of d.projects) {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.title !== 'string'
      || !Array.isArray(p.columns) || !Array.isArray(p.songs) || typeof p.cells !== 'object') {
      return { ok: false, reason: 'A project in the file is incomplete or damaged.' }
    }
  }
  const w = typeof d.inProgressWeight === 'number' && d.inProgressWeight >= 0 && d.inProgressWeight <= 1 ? d.inProgressWeight : 0.5
  // older data may lack the events list
  const projects = d.projects.map((p) => ({ ...p, events: Array.isArray(p.events) ? p.events : [] }))
  return { ok: true, data: { projects, inProgressWeight: w } }
}

/** Read a backup file chosen by the user. */
export async function readBackupFile(file: File): Promise<{ ok: true; data: AppData; exportedAt?: string } | { ok: false; reason: string }> {
  let json: unknown
  try {
    json = JSON.parse(await file.text())
  } catch {
    return { ok: false, reason: 'That file isn’t valid JSON.' }
  }
  const b = json as Partial<BackupFile>
  if (b?.app !== 'punch-list') return { ok: false, reason: 'That isn’t a Punch List backup file.' }
  if (b.schema !== 1) return { ok: false, reason: `This backup is from a newer version of Punch List (schema ${b.schema}).` }
  const v = validateData(b.data)
  return v.ok ? { ...v, exportedAt: b.exportedAt } : v
}
