import { cellKey, type CellState, type Project, type Song } from './types'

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

export const songTally = (project: Project, song: Song, w: number) => tally(songStates(project, song), w)

/** Pools every cell in the project, so songs are weighted by how much work they have. */
export const projectTally = (project: Project, w: number) =>
  tally(project.songs.flatMap((s) => songStates(project, s)), w)

/** True when every applicable *part* column is done (stages don't count). */
export function partsComplete(project: Project, song: Song): boolean {
  const parts = project.columns.filter((c) => c.kind === 'part')
  const states = parts.map((c) => stateOf(project, song.id, c.id)).filter((s) => s !== 'na')
  return states.length > 0 && states.every((s) => s === 'done')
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
