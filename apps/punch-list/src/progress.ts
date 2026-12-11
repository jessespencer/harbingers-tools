import { cellKey, type BuiltinKind, type CellState, type ColumnKind, type Project, type Song } from './types'

export interface Tally {
  done: number
  progress: number
  applicable: number
  /** 0..1 */
  doneShare: number
  /** 0..1, already weighted */
  progressShare: number
  /** 0..1 */
  percent: number
}

export function tally(states: CellState[], inProgressWeight: number): Tally {
  let done = 0
  let progress = 0
  let applicable = 0
  for (const s of states) {
    if (s === 'na') continue
    applicable++
    if (s === 'done') done++
    else if (s === 'progress') progress++
  }
  const doneShare = applicable ? done / applicable : 0
  const progressShare = applicable ? (progress * inProgressWeight) / applicable : 0
  return { done, progress, applicable, doneShare, progressShare, percent: doneShare + progressShare }
}

export const stateOf = (project: Project, songId: string, columnId: string): CellState =>
  project.cells[cellKey(songId, columnId)]?.state ?? 'next'

export const songStates = (project: Project, song: Song) => project.columns.map((c) => stateOf(project, song.id, c.id))

/**
 * The four built-in phases a song goes through, in order. Weights say how much
 * of a record's progress each phase is worth; a phase with no columns (or all
 * N/A) drops out and the rest scale up to fill in.
 */
export const PHASES = [
  { kind: 'part', name: 'Tracking', did: 'Tracked', doing: 'Tracking', weight: 0.6 },
  { kind: 'edit', name: 'Edit', did: 'Edited', doing: 'Editing', weight: 0.1 },
  { kind: 'mix', name: 'Mix', did: 'Mixed', doing: 'Mixing', weight: 0.2 },
  { kind: 'master', name: 'Master', did: 'Mastered', doing: 'Mastering', weight: 0.1 },
] as const satisfies readonly { kind: BuiltinKind; name: string; did: string; doing: string; weight: number }[]

export interface Phase {
  kind: ColumnKind
  name: string
  did: string
  doing: string
  weight: number
}

/** What a section the user added is worth, like Edit or Master. */
export const SECTION_WEIGHT = 0.1

/**
 * A project's sections in order: the built-in phases, each followed by the
 * project's own sections that were placed after it (which can chain).
 */
export function phasesOf(project: Pick<Project, 'sections'>): Phase[] {
  const own = project.sections ?? []
  const out: Phase[] = []
  const seen = new Set<string>()
  const place = (ph: Phase) => {
    if (seen.has(ph.kind)) return
    seen.add(ph.kind); out.push(ph)
    for (const s of own) if (s.after === ph.kind) place({ kind: s.id, name: s.name, did: s.name, doing: s.name, weight: SECTION_WEIGHT })
  }
  PHASES.forEach(place)
  // anything whose anchor is gone goes at the end
  for (const s of own) place({ kind: s.id, name: s.name, did: s.name, doing: s.name, weight: SECTION_WEIGHT })
  return out
}

/** Where a section sits in the project's order (-1 if the project has no such section). */
export const phaseIndex = (project: Pick<Project, 'sections'>, k: ColumnKind) => phasesOf(project).findIndex((p) => p.kind === k)

type Pair = readonly [Project, Song]

/** The sections to pool the given songs over: one project's own order, or every section any of them has. */
function phasesFor(pairs: Pair[]): Phase[] {
  const projects = [...new Set(pairs.map(([p]) => p))]
  if (projects.length === 1) return phasesOf(projects[0])
  const all = new Map<string, Phase>()
  for (const p of projects) for (const ph of phasesOf(p)) if (!all.has(ph.kind)) all.set(ph.kind, ph)
  return [...all.values()]
}

/** One tally per section, pooling the given songs' cells. */
export function phaseTallies(pairs: Pair[], w: number, phases: Phase[] = phasesFor(pairs)): Tally[] {
  return phases.map((ph) => tally(pairs.flatMap(([p, s]) => p.columns.filter((c) => c.kind === ph.kind).map((c) => stateOf(p, s.id, c.id))), w))
}

/** Blend per-section tallies by section weight. Counts are plain sums. */
export function combine(byPhase: Tally[], phases: readonly { weight: number }[] = PHASES): Tally {
  let W = 0, ds = 0, ps = 0, done = 0, progress = 0, applicable = 0
  byPhase.forEach((t, i) => {
    done += t.done; progress += t.progress; applicable += t.applicable
    if (!t.applicable) return
    const wt = phases[i].weight
    W += wt; ds += wt * t.doneShare; ps += wt * t.progressShare
  })
  const doneShare = W ? ds / W : 0
  const progressShare = W ? ps / W : 0
  return { done, progress, applicable, doneShare, progressShare, percent: doneShare + progressShare }
}

const pooled = (pairs: Pair[], w: number) => { const phases = phasesFor(pairs); return combine(phaseTallies(pairs, w, phases), phases) }

export const songTally = (project: Project, song: Song, w: number) => pooled([[project, song]], w)

export const projectTally = (project: Project, w: number) => pooled(project.songs.map((s) => [project, s] as const), w)

/** Every song of every project, phase-weighted: the dashboard's overall number. */
export const poolTally = (projects: Project[], w: number) => pooled(projects.flatMap((p) => p.songs.map((s) => [p, s] as const)), w)

/**
 * Where a song is: the index of the first section with work left, or the
 * number of sections when every one is done. Sections with nothing to do are skipped.
 */
export function songStage(project: Project, song: Song): number {
  const phases = phasesOf(project)
  for (let i = 0; i < phases.length; i++) {
    const states = project.columns.filter((c) => c.kind === phases[i].kind).map((c) => stateOf(project, song.id, c.id)).filter((s) => s !== 'na')
    if (states.some((s) => s !== 'done')) return i
  }
  return phases.length
}

/** True when a song has something to do and all of it is done. */
export const songDone = (project: Project, song: Song) =>
  songStage(project, song) === phasesOf(project).length && songStates(project, song).some((s) => s === 'done')

/** A column's cells open up once every earlier phase is done for that song. */
export const unlocked = (project: Project, song: Song, kind: ColumnKind) => songStage(project, song) >= phaseIndex(project, kind)

/** Tracking and editing done, mix not yet: the "RDY" moment. */
export const readyToMix = (project: Project, song: Song) => {
  const st = songStage(project, song)
  return st >= phaseIndex(project, 'mix') && st < phasesOf(project).length && songStates(project, song).some((s) => s === 'done')
}

/** Every song done (and there is at least one). */
export const projectDone = (project: Project) => project.songs.length > 0 && project.songs.every((s) => songDone(project, s))

/**
 * Where a record is as a whole: the phase its least-advanced song is in, and
 * how many songs have finished that phase. `null` phase means done.
 */
export function projectStatus(project: Project): { phase: Phase | null; finished: number; total: number } {
  const phases = phasesOf(project)
  if (!project.songs.length) return { phase: phases[0], finished: 0, total: 0 }
  if (projectDone(project)) return { phase: null, finished: project.songs.length, total: project.songs.length }
  const stage = Math.min(...project.songs.map((s) => songStage(project, s)))
  return { phase: phases[stage], finished: project.songs.filter((s) => songStage(project, s) > stage).length, total: project.songs.length }
}

/** Per phase that has columns: how many songs have finished it, and the phase's own tally. */
export function phaseSummary(project: Project, w: number) {
  const phases = phasesOf(project)
  const tallies = phaseTallies(project.songs.map((s) => [project, s] as const), w, phases)
  return phases.map((ph, i) => ({
    phase: ph,
    tally: tallies[i],
    finished: project.songs.filter((s) => songStage(project, s) > i).length,
    has: project.columns.some((c) => c.kind === ph.kind),
  })).filter((x) => x.has)
}

export const pct = (n: number) => `${Math.round(n * 100)}%`

/** When a project was last worked on: its latest cell change, or when it was made. */
export const lastActive = (p: Project) => p.events.reduce((m, e) => Math.max(m, e.at), p.createdAt)

/** A project's year: the one set on it, or the year it was created. */
export const projectYear = (p: Project) => p.year ?? new Date(p.createdAt).getFullYear()

/** Read a typed year: four digits in a sane range, else nothing. */
export const parseYear = (s: string) => {
  const n = Number(s.trim())
  return /^\d{4}$/.test(s.trim()) && n >= 1900 && n <= 2200 ? n : undefined
}
