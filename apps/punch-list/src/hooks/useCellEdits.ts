import { useState } from 'react'
import { cellChangeAnnouncement } from '../a11y'
import { toast } from '../components/Toasts'
import { stateOf } from '../progress'
import { useStore } from '../store'
import type { CellState, Column, Project, Song } from '../types'
import type { BoardCursor } from './useBoardCursor'

export type CellRef = { songId: string; columnId: string }

/**
 * Setting cells from the keyboard and the cell menu: the cells in the selection,
 * skipping locked songs (with an Unlock toast), and the board's live region that says what changed.
 */
export function useCellEdits(project: Project, songs: Song[], cols: Column[], range: BoardCursor['range']) {
  const setCells = useStore((s) => s.setCells)
  const updateSong = useStore((s) => s.updateSong)
  // the board's live region: what just changed, from the keyboard or the cell menu (never remote sync)
  const [said, setSaid] = useState({ text: '', n: 0 })
  const announce = (text: string) => { if (text) setSaid((p) => ({ text, n: p.n + 1 })) }

  const targets = () => {
    const out: CellRef[] = []
    for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) {
      if (songs[r] && cols[c]) out.push({ songId: songs[r].id, columnId: cols[c].id })
    }
    return out
  }
  /** Drop cells on locked songs; if that leaves nothing, say why (and offer to unlock). */
  const unlockedOnly = (t: CellRef[]) => {
    const open = t.filter((x) => !project.songs.find((s) => s.id === x.songId)?.locked)
    if (t.length && !open.length) {
      const ids = [...new Set(t.map((x) => x.songId))]
      const names = ids.map((id) => project.songs.find((s) => s.id === id)?.title).filter(Boolean)
      toast(`${names.length === 1 ? `“${names[0]}” is` : `${names.length} songs are`} locked`, {
        action: { label: 'Unlock', run: () => ids.forEach((id) => updateSong(project.id, id, { locked: false })) },
      })
    }
    return open
  }
  /** Say what was set; when every cell was locked the Unlock toast already says why. */
  const announceSet = (all: CellRef[], open: CellRef[], state: CellState) => {
    if (!open.length) return
    const named = open.map((x) => ({ song: project.songs.find((s) => s.id === x.songId)?.title ?? '', column: cols.find((c) => c.id === x.columnId)?.name ?? '' }))
    announce(cellChangeAnnouncement(named, state, all.length - open.length))
  }
  /** The number keys: set the selection (N/A on cells that are all N/A already flips them back). */
  const applyToSelection = (state: CellState) => {
    const all = targets()
    const t = unlockedOnly(all)
    if (!t.length) return
    if (state === 'na' && t.every((x) => stateOf(project, x.songId, x.columnId) === 'na')) state = 'next'
    setCells(project.id, t, state)
    announceSet(all, t, state)
  }
  /** The cell menu: set the selection as picked. */
  const setSelection = (state: CellState) => {
    const all = targets()
    const t = unlockedOnly(all)
    if (t.length) { setCells(project.id, t, state); announceSet(all, t, state) }
  }

  return { said, announce, targets, unlockedOnly, announceSet, applyToSelection, setSelection }
}

export type CellEdits = ReturnType<typeof useCellEdits>
