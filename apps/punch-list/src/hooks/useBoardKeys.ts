import { useEffect } from 'react'
import { navigate } from '../App'
import { shouldIgnoreBoardKey } from '../boardKeys'
import { stateOf } from '../progress'
import { useStore } from '../store'
import type { CellState, Column, Project, Song } from '../types'
import type { BoardCursor } from './useBoardCursor'
import type { CellEdits } from './useCellEdits'

const KEY_STATE: Record<string, CellState> = { '1': 'next', '2': 'progress', '3': 'done' }

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
  k: [-1, 0], j: [1, 0], h: [0, -1], l: [0, 1], K: [-1, 0], J: [1, 0], H: [0, -1],
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** The board's panels and modes that the keys open, close and toggle. */
export interface BoardKeysUi {
  drawerSong: string | null; setDrawerSong: (id: string | null) => void
  filterCol: string | null; setFilterCol: React.Dispatch<React.SetStateAction<string | null>>
  showHelp: boolean; setShowHelp: React.Dispatch<React.SetStateAction<boolean>>
  setNoteFor: (cell: { songId: string; columnId: string }) => void
}

/**
 * The board's window-level shortcuts: cursor moves (arrows, hjkl, Shift selects), 1/2/3/0 set,
 * Space cycles, n note, Shift+L lock, Enter opens the song, ⌥↑/↓ moves it, w, /, ? and Esc.
 * While the cell menu is open, its own keys apply instead.
 */
export function useBoardKeys({ project, songs, cols, nav, edits, blocked, menu, ui }: {
  project: Project; songs: Song[]; cols: Column[]; nav: BoardCursor; edits: CellEdits
  /** One of the board's own dialogs is open (note, add song or column, settings): leave the keys to it. */
  blocked: boolean
  /** The cell menu, while it's open. */
  menu: { set: (s: CellState) => void; note: () => void; close: () => void } | null
  ui: BoardKeysUi
}) {
  const placeSong = useStore((s) => s.placeSong)
  const cycleCell = useStore((s) => s.cycleCell)
  const updateSong = useStore((s) => s.updateSong)
  const updateSettings = useStore((s) => s.updateSettings)
  const whiteboard = useStore((s) => s.settings.boardStyle === 'whiteboard')
  const { cursor, setCursor, anchor, setAnchor, setKbd, focusCursor } = nav
  const { announce, announceSet, applyToSelection, unlockedOnly } = edits
  const { drawerSong, setDrawerSong, filterCol, setFilterCol, showHelp, setShowHelp, setNoteFor } = ui

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shouldIgnoreBoardKey(e, document) || blocked) return
      if (e.metaKey || e.ctrlKey) return
      if (menu) {
        // while the menu is open its own shortcuts apply
        e.preventDefault()
        if (e.key === 'Escape') menu.close()
        else if (KEY_STATE[e.key]) menu.set(KEY_STATE[e.key])
        else if (e.key === '0') menu.set('na')
        else if (e.key === 'n') menu.note()
        return
      }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        // Alt+↑/↓: move the song itself
        e.preventDefault()
        const up = e.key === 'ArrowUp'
        const song = songs[cursor.r], other = songs[cursor.r + (up ? -1 : 1)]
        if (song && other) {
          placeSong(project.id, song.id, other.id, !up)
          focusCursor.current = true
          setKbd(true); setAnchor(null)
          setCursor((p) => ({ ...p, r: p.r + (up ? -1 : 1) }))
        }
        return
      }
      if (MOVES[e.key]) {
        e.preventDefault()
        setKbd(true)
        focusCursor.current = true
        const [dr, dc] = MOVES[e.key]
        if (e.shiftKey) setAnchor((a) => a ?? cursor)
        else setAnchor(null)
        setCursor((p) => ({ r: clamp(p.r + dr, 0, songs.length - 1), c: clamp(p.c + dc, 0, cols.length - 1) }))
        return
      }
      const song = songs[cursor.r]
      const col = cols[cursor.c]
      if (KEY_STATE[e.key]) { e.preventDefault(); applyToSelection(KEY_STATE[e.key]); return }
      switch (e.key) {
        case '0': e.preventDefault(); applyToSelection('na'); break
        case ' ': if (song && col) {
          e.preventDefault()
          const one = [{ songId: song.id, columnId: col.id }]
          if (unlockedOnly(one).length) {
            cycleCell(project.id, song.id, col.id)
            const now = useStore.getState().projects.find((p) => p.id === project.id)
            if (now) announceSet(one, one, stateOf(now, song.id, col.id))
          }
        } break
        case 'n': if (song && col) { e.preventDefault(); setNoteFor({ songId: song.id, columnId: col.id }) } break
        case 'L': if (song) { updateSong(project.id, song.id, { locked: !song.locked }); announce(`${song.title} ${song.locked ? 'unlocked' : 'locked'}`) } break
        case 'Enter': if (song) { e.preventDefault(); setDrawerSong(song.id) } break
        case 'w': updateSettings({ boardStyle: whiteboard ? 'clean' : 'whiteboard' }); break
        case '/': e.preventDefault(); if (col) { setFilterCol((f) => (f === col.id ? null : col.id)); setCursor((p) => ({ ...p, r: 0 })); setAnchor(null) } break
        case '?': setShowHelp((s) => !s); break
        case 'Escape':
          if (drawerSong) setDrawerSong(null)
          else if (anchor) setAnchor(null)
          else if (filterCol) setFilterCol(null)
          else if (showHelp) setShowHelp(false)
          else navigate('/')
          break
      }
    }
    // re-subscribed every render, so the handler always sees the latest board
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}
