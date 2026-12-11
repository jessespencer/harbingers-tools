import { Lock } from 'lucide-react'
import { cellLabel } from '../../a11y'
import type { PhoneCells } from '../../hooks/usePhoneCells'
import { isWaiting, partStateText } from '../../phoneBoard'
import { cellKey, type CellState, type Column, type Project, type Song } from '../../types'
import { Led } from '../CellView'

const TEXT: Record<CellState | 'waiting', string> = {
  done: 'text-[var(--ok-text)]',
  progress: 'text-[var(--warn-text)]',
  next: 'text-[var(--muted)]',
  na: 'text-[var(--muted)]',
  waiting: 'text-[var(--muted)]',
}

/**
 * One cell as a list row: its name (a part in the song sheet, a song in By part), the
 * state written out and a big LED. Tap cycles it like a grid click; hold or right-click
 * opens the cell menu. A note shows under the name, with the grid's blue note mark.
 */
export function PhonePartRow({ project, song, column, cells, number, minH = 56 }: {
  project: Project; song: Song; column: Column; cells: PhoneCells
  /** By part: the song's number, shown before its title (and the row is named by the song). */
  number?: number
  minH?: number
}) {
  const cell = project.cells[cellKey(song.id, column.id)]
  const state = cell?.state ?? 'next'
  const waiting = isWaiting(project, song, column, state)
  const note = cell?.note?.trim()
  const byPart = number !== undefined
  return (
    <button type="button" data-phone-cell={`${song.id}:${column.id}`}
      aria-label={cellLabel(song, column, cell, { waiting })}
      onClick={() => cells.cycle(song, column)}
      {...cells.pressHandlers(song.id, column.id)}
      style={{ minHeight: minH }}
      className={`no-callout w-full flex items-center gap-3 px-4 py-2.5 text-left !outline-offset-[-3px] transition-colors hover:bg-[var(--hover-2)] active:bg-[var(--hover-2)] ${song.locked ? 'cursor-not-allowed' : ''}`}>
      {byPart && <span aria-hidden className="font-mono text-[12px] text-[var(--muted)] tabular-nums w-5 shrink-0 self-start pt-[3px]">{String(number).padStart(2, '0')}</span>}
      <span aria-hidden className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-[15px] leading-snug font-medium break-words">
          <span className="min-w-0">{byPart ? song.title : column.name}</span>
          {byPart && song.locked && <Lock size={12} strokeWidth={2} className="shrink-0 text-[var(--muted)]" />}
        </span>
        {note && <span className="text-[13px] leading-snug text-[var(--muted)] break-words">{note}</span>}
      </span>
      <span aria-hidden className={`shrink-0 font-mono text-[10.5px] uppercase tracking-[.08em] ${TEXT[waiting ? 'waiting' : state]}`}>{partStateText(state, waiting)}</span>
      <span aria-hidden className={`relative shrink-0 size-7 grid place-items-center ${waiting ? 'opacity-35' : ''}`}>
        <Led state={state} size="lg" />
        {note && <span className="absolute -top-0.5 -right-0.5 size-[6px] rounded-full bg-[var(--led-blue)] shadow-[0_0_4px_var(--led-blue)]" />}
      </span>
    </button>
  )
}
