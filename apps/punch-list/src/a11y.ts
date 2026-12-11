import type { CellState } from './types'

/** What a screen reader says for each cell state (matches the legend). */
export const STATE_LABEL: Record<CellState, string> = {
  next: 'Next up',
  progress: 'In progress',
  done: 'Done',
  na: 'N/A',
}

/**
 * The accessible name of one board cell, e.g. "If I Knew, Drums: Done, note: warmer tone, locked".
 * `waiting`: the cell's phase hasn't opened yet (drawn dimmed on the board).
 */
export function cellLabel(
  song: { title: string; locked?: boolean },
  column: { name: string },
  cell: { state?: CellState; note?: string } | undefined,
  opts: { waiting?: boolean } = {},
): string {
  const parts = [`${song.title}, ${column.name}: ${STATE_LABEL[cell?.state ?? 'next']}`]
  const note = cell?.note?.trim()
  if (note) parts.push(`note: ${note}`)
  if (song.locked) parts.push('locked')
  if (opts.waiting) parts.push('waiting')
  return parts.join(', ')
}

/**
 * What the live region says after cells change from the keyboard or the cell menu.
 * `changed`: the cells that were set; `skipped`: cells left alone because their song is locked.
 */
export function cellChangeAnnouncement(
  changed: { song: string; column: string }[],
  state: CellState,
  skipped = 0,
): string {
  const label = STATE_LABEL[state]
  const n = changed.length
  const columns = [...new Set(changed.map((c) => c.column))]
  let text: string
  if (n === 0) text = ''
  else if (n === 1) text = `${changed[0].song}, ${changed[0].column} set to ${label}`
  else if (columns.length === 1) text = `${columns[0]} set to ${label} for ${n} cells`
  else text = `${n} cells set to ${label}`
  if (skipped) {
    const why = `${skipped} locked ${skipped === 1 ? 'cell' : 'cells'} skipped`
    text = text ? `${text}, ${why}` : why
  }
  return text
}
