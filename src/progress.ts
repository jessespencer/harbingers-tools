import { cellKey, type CellState, type ColumnKind, type Project, type Song } from './types'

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
 * The four phases a song goes through, in order. Weights say how much of a
 * record's progress each phase is worth; a phase with no columns (or all N/A)
 * drops out and the rest scale up to fill in.
 */
export const PHASES = [
  { kind: 'part', name: 'Tracking', did: 'Tracked', doing: 'Tracking', weight: 0.6 },
  { kind: 'edit', name: 'Edit', did: 'Edited', doing: 'Editing', weight: 0.1 },
  { kind: 'mix', name: 'Mix', did: 'Mixed', doing: 'Mixing', weight: 0.2 },
  { kind: 'master', name: 'Master', did: 'Mastered', doing: 'Mastering', weight: 0.1 },
] as const satisfies readonly { kind: ColumnKind; name: string; did: string; doing: string; weight: number }[]

export type Phase = (typeof PHASES)[number]

export const phaseIndex = (k: ColumnKind) => PHASES.findIndex((p) => p.kind === k)

type Pair = readonly [Project, Song]

/** One tally per phase, pooling the given songs' cells. */
export function phaseTallies(pairs: Pair[], w: number): Tally[] {
  return PHASES.map((ph) => tally(pairs.flatMap(([p, s]) => p.columns.filter((c) => c.kind === ph.kind).map((c) => stateOf(p, s.id, c.id))), w))
}

/** Blend per-phase tallies by phase weight. Counts are plain sums. */
export function combine(byPhase: Tally[]): Tally {
  let W = 0, ds = 0, ps = 0, done = 0, progress = 0, applicable = 0
  byPhase.forEach((t, i) => {
    done += t.done; progress += t.progress; applicable += t.applicable
    if (!t.applicable) return
    const wt = PHASES[i].weight
    W += wt; ds += wt * t.doneShare; ps += wt * t.progressShare
  })
  const doneShare = W ? ds / W : 0
  const progressShare = W ? ps / W : 0
  return { done, progress, applicable, doneShare, progressShare, percent: doneShare + progressShare }
}

export const songTally = (project: Project, song: Song, w: number) => combine(phaseTallies([[project, song]], w))

export const projectTally = (project: Project, w: number) => combine(phaseTallies(project.songs.map((s) => [project, s] as const), w))

/** Every song of every project, phase-weighted: the dashboard's overall number. */
export const poolTally = (projects: Project[], w: number) => combine(phaseTallies(projects.flatMap((p) => p.songs.map((s) => [p, s] as const)), w))

/**
 * Where a song is: the index of the first phase with work left, or
 * PHASES.length when every phase is done. Phases with nothing to do are skipped.
 */
export function songStage(project: Project, song: Song): number {
  for (let i = 0; i < PHASES.length; i++) {
    const states = project.columns.filter((c) => c.kind === PHASES[i].kind).map((c) => stateOf(project, song.id, c.id)).filter((s) => s !== 'na')
    if (states.some((s) => s !== 'done')) return i
  }
  return PHASES.length
}

/** True when a song has something to do and all of it is done. */
export const songDone = (project: Project, song: Song) =>
  songStage(project, song) === PHASES.length && songStates(project, song).some((s) => s === 'done')

/** A column's cells open up once every earlier phase is done for that song. */
export const unlocked = (project: Project, song: Song, kind: ColumnKind) => songStage(project, song) >= phaseIndex(kind)

/** Tracking and editing done, mix not yet: the "RDY" moment. */
export const readyToMix = (project: Project, song: Song) => {
  const st = songStage(project, song)
  return st >= phaseIndex('mix') && st < PHASES.length && songStates(project, song).some((s) => s === 'done')
}

/** Every song done (and there is at least one). */
export const projectDone = (project: Project) => project.songs.length > 0 && project.songs.every((s) => songDone(project, s))

/**
 * Where a record is as a whole: the phase its least-advanced song is in, and
 * how many songs have finished that phase. `null` phase means done.
 */
export function projectStatus(project: Project): { phase: Phase | null; finished: number; total: number } {
  if (!project.songs.length) return { phase: PHASES[0], finished: 0, total: 0 }
  if (projectDone(project)) return { phase: null, finished: project.songs.length, total: project.songs.length }
  const stage = Math.min(...project.songs.map((s) => songStage(project, s)))
  return { phase: PHASES[stage], finished: project.songs.filter((s) => songStage(project, s) > stage).length, total: project.songs.length }
}

/** Per phase that has columns: how many songs have finished it, and the phase's own tally. */
export function phaseSummary(project: Project, w: number) {
  const tallies = phaseTallies(project.songs.map((s) => [project, s] as const), w)
  return PHASES.map((ph, i) => ({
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
