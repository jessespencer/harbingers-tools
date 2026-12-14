import { PHASES, phaseIndex } from './progress'
import type { Column, ColumnKind, Project } from './types'

/**
 * Bring saved projects up to date. Runs on every load, sync and import, so it
 * must be idempotent, and deterministic: two devices migrating the same data
 * must produce identical results, or the sync would see a conflict.
 *
 * Schema 2 (phases): the old "stage" columns become Edit columns, except
 * "Mix Ready", which goes away (the RDY marker already shows it), and every
 * project gains a Mix and a Master column.
 */
export const SCHEMA = 2

const BUILTIN = new Set<string>(PHASES.map((p) => p.kind))

/**
 * Seed artwork was saved with the app's base path, and self-hosted copies
 * served the app at / before it moved to /punch-list/. Point those old
 * /seed/… paths at the app's own copy.
 */
export function moveSeedArtwork(p: Project, base = import.meta.env.BASE_URL): Project {
  return p.artwork?.startsWith('/seed/') && base !== '/' ? { ...p, artwork: `${base}${p.artwork.slice(1)}` } : p
}

export function migrateProject(input: Project): Project {
  const p = moveSeedArtwork(input)
  const old = (p.schema ?? 1) < SCHEMA
  // the built-in phases plus the project's own sections
  const KINDS = new Set<string>([...BUILTIN, ...(p.sections ?? []).map((s) => s.id)])
  const raw = p.columns as (Omit<Column, 'kind'> & { kind: string })[]
  const dropped = new Set<string>()
  let columns: Column[] = []
  for (const c of raw) {
    if (c.kind === 'stage' && old && /^mix\s*ready$/i.test(c.name.trim())) { dropped.add(c.id); continue }
    const kind: ColumnKind = KINDS.has(c.kind) ? (c.kind as ColumnKind) : c.kind === 'stage' ? 'edit' : 'part'
    columns.push(kind === c.kind ? (c as Column) : { ...c, kind })
  }
  if (old) {
    if (!columns.some((c) => c.kind === 'mix')) columns.push({ id: `${p.id}-mix`, name: 'Mix', kind: 'mix' })
    if (!columns.some((c) => c.kind === 'master')) columns.push({ id: `${p.id}-master`, name: 'Master', kind: 'master' })
  }
  // sections stay in order: tracking, edit, mix, master and the project's own (stable within each)
  const sorted = columns.map((c, i) => [c, i] as const).sort((a, b) => phaseIndex(p, a[0].kind) - phaseIndex(p, b[0].kind) || a[1] - b[1]).map(([c]) => c)
  const reordered = sorted.some((c, i) => c !== columns[i])
  columns = sorted

  const changedCols = old || reordered || columns.length !== raw.length || columns.some((c, i) => c !== raw[i])
  if (!changedCols && p.schema === SCHEMA) return p

  let cells = p.cells
  if (dropped.size) {
    cells = Object.fromEntries(Object.entries(p.cells).filter(([k]) => !dropped.has(k.slice(k.indexOf(':') + 1))))
  }
  return { ...p, columns, cells, schema: SCHEMA }
}

/** Migrate a list of projects; `changed` says whether anything was rewritten. */
export function migrateProjects(projects: Project[]): { projects: Project[]; changed: boolean } {
  let changed = false
  const out = projects.map((p) => {
    const m = migrateProject(p)
    if (m !== p) changed = true
    return m
  })
  return { projects: changed ? out : projects, changed }
}
