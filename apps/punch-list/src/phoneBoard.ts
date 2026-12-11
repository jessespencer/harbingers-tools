import { STATE_LABEL } from './a11y'
import { phaseIndex, phaseSummary, phasesOf, pct, songStage, stateOf, type Phase } from './progress'
import { readItem, writeItem } from './storage'
import type { CellState, Column, Project, Song } from './types'

// The phone board's pure pieces: the header's stats line, the per-part counts,
// what each part row says, and which list view was picked last.

/** The phone board's views: the two lists, or the desktop grid scrolled sideways. */
export type PhoneView = 'song' | 'part' | 'grid'

export const PHONE_VIEW_KEY = 'punch-list-phone-view'

export function readPhoneView(): PhoneView {
  const v = readItem(PHONE_VIEW_KEY)
  return v === 'part' || v === 'grid' ? v : 'song'
}

export const writePhoneView = (v: PhoneView) => { writeItem(PHONE_VIEW_KEY, v) }

/**
 * The header's one line of phase stats, from the same numbers as the desktop
 * header: tracking as a weighted %, every other section as songs finished of all.
 */
export function phaseStats(project: Project, w: number): { kind: string; label: string; value: string }[] {
  const n = project.songs.length
  return phaseSummary(project, w).map(({ phase, tally, finished }) => ({
    kind: phase.kind,
    label: phase.did,
    value: phase.kind === 'part' ? pct(tally.percent) : `${finished}/${n}`,
  }))
}

/** A cell still needs doing: the same rule as the "songs still needing" filter. */
export const stillNeeds = (state: CellState) => state !== 'done' && state !== 'na'

/** How many songs still need each column, by column id. */
export function partCounts(project: Project): Record<string, number> {
  const out: Record<string, number> = {}
  for (const c of project.columns) out[c.id] = project.songs.filter((s) => stillNeeds(stateOf(project, s.id, c.id))).length
  return out
}

/** "Bass · 3 of 5 done": songs with the part done, of the songs it applies to (N/A left out). */
export function partSummary(project: Project, column: Column): string {
  const states = project.songs.map((s) => stateOf(project, s.id, column.id)).filter((s) => s !== 'na')
  const done = states.filter((s) => s === 'done').length
  return `${column.name} · ${done} of ${states.length} done`
}

/** A cell's phase hasn't opened yet for this song (the grid draws it dimmed). */
export const isWaiting = (project: Project, song: Song, column: Column, state: CellState) =>
  state === 'next' && phaseIndex(project, column.kind) > songStage(project, song)

/** What a part row says about its cell: the legend's words, or "Waiting" for a phase not yet open. */
export const partStateText = (state: CellState, waiting: boolean) => (waiting ? 'Waiting' : STATE_LABEL[state])

/** A song's columns grouped by section, in board order, with how many are done of those that apply. */
export function songPhaseGroups(project: Project, song: Song): { phase: Phase; columns: Column[]; done: number; total: number }[] {
  return phasesOf(project)
    .map((phase) => {
      const columns = project.columns.filter((c) => c.kind === phase.kind)
      const states = columns.map((c) => stateOf(project, song.id, c.id)).filter((s) => s !== 'na')
      return { phase, columns, done: states.filter((s) => s === 'done').length, total: states.length }
    })
    .filter((g) => g.columns.length)
}

/** The accessible name of a song row, e.g. "If I Knew, 63%, 4 of 12 parts done, locked". */
export function songRowLabel(song: Song, percent: number, opts: { done: number; applicable: number; finished: boolean; ready: boolean }): string {
  const parts = [song.title]
  if (opts.finished) parts.push('done')
  else if (opts.ready) parts.push('ready to mix')
  parts.push(pct(percent), `${opts.done} of ${opts.applicable} parts done`)
  if (song.locked) parts.push('locked')
  return parts.join(', ')
}
