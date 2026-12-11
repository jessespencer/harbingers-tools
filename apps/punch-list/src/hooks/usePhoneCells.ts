import { useRef, useState } from 'react'
import { createLongPress } from '../pointerPress'
import { stateOf } from '../progress'
import { useStore } from '../store'
import type { CellState, Column, Project, Song } from '../types'
import { useCellEdits, type CellRef } from './useCellEdits'
import { useSwallowTap } from './useSwallowTap'

type MenuAt = CellRef & { x: number; y: number }

/**
 * The phone board's part rows: a tap cycles the cell like a grid click; a touch hold
 * (or right-click) opens the grid's cell menu for it. Locked songs refuse with the same
 * Unlock toast, and every change is said in the board's live region.
 */
export function usePhoneCells(project: Project) {
  const cycleCell = useStore((s) => s.cycleCell)
  const setNote = useStore((s) => s.setNote)
  const [menu, setMenu] = useState<MenuAt | null>(null)
  const [noteFor, setNoteFor] = useState<CellRef | null>(null)
  // the cell menu acts on one cell: the grid's selection, sized to that cell
  const r = menu ? project.songs.findIndex((s) => s.id === menu.songId) : -1
  const c = menu ? project.columns.findIndex((col) => col.id === menu.columnId) : -1
  const edits = useCellEdits(project, project.songs, project.columns, { r0: r, r1: r, c0: c, c1: c })
  const tap = useSwallowTap()
  const [hold] = useState(() => createLongPress())
  // the row that opened the menu or note editor gets focus back
  const returnTo = useRef<HTMLElement | null>(null)
  const refocus = () => { const el = returnTo.current; if (el?.isConnected) requestAnimationFrame(() => el.focus({ preventScroll: true })) }

  const cycle = (song: Song, col: Column) => {
    // the tap that ends a hold opened the menu; it doesn't also cycle
    if (Date.now() < tap.until.current) return
    const one = [{ songId: song.id, columnId: col.id }]
    if (!edits.unlockedOnly(one).length) return
    cycleCell(project.id, song.id, col.id)
    const now = useStore.getState().projects.find((p) => p.id === project.id)
    if (now) edits.announceSet(one, one, stateOf(now, song.id, col.id))
  }

  const openMenu = (el: HTMLElement, x: number, y: number, songId: string, columnId: string) => {
    returnTo.current = el
    setMenu({ x, y, songId, columnId })
  }

  /** Touch hold and right-click handlers for a part row. */
  const pressHandlers = (songId: string, columnId: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'touch') return
      const { clientX: x, clientY: y } = e
      const el = e.currentTarget
      hold.start(x, y, () => openMenu(el, x, y, songId, columnId))
    },
    onPointerMove: (e: React.PointerEvent) => hold.move(e.clientX, e.clientY),
    onPointerUp: () => { if (hold.end()) tap.swallow() },
    onPointerCancel: () => hold.end(),
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault()
      // Android sends contextmenu on a long-press too: one menu, and no tap after it
      if (hold.pending) { hold.end(); tap.swallow() }
      let { clientX: x, clientY: y } = e
      // the keyboard's menu key has no pointer: open under the row
      if (!x && !y) { const b = e.currentTarget.getBoundingClientRect(); x = b.right - 240; y = b.bottom }
      openMenu(e.currentTarget, x, y, songId, columnId)
    },
    // the menu key or Shift+F10, where the browser doesn't turn them into a contextmenu event
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return
      e.preventDefault()
      const box = e.currentTarget.getBoundingClientRect()
      openMenu(e.currentTarget, box.right - 240, box.bottom, songId, columnId)
    },
  })

  const menuSet = (state: CellState) => { edits.setSelection(state); setMenu(null); refocus() }
  const menuNote = () => { if (menu) setNoteFor({ songId: menu.songId, columnId: menu.columnId }); setMenu(null) }
  const closeMenu = () => { setMenu(null); refocus() }
  const saveNote = (v: string) => { if (noteFor) setNote(project.id, noteFor.songId, noteFor.columnId, v); setNoteFor(null); refocus() }
  const cancelNote = () => { setNoteFor(null); refocus() }

  return { menu, noteFor, edits, tap, cycle, pressHandlers, menuSet, menuNote, closeMenu, saveNote, cancelNote }
}

export type PhoneCells = ReturnType<typeof usePhoneCells>
