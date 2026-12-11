import { useEffect, useRef, useState, type RefObject } from 'react'
import { createLongPress } from '../pointerPress'
import { stateOf } from '../progress'
import { useStore } from '../store'
import type { Column, Project, Song } from '../types'
import type { BoardCursor, Pos } from './useBoardCursor'
import type { CellEdits } from './useCellEdits'

/**
 * The mouse and touch on cells. Mouse: click = cycle, drag = select range, shift-click = extend,
 * alt-click = N/A; the highlight follows the pointer. Touch: a long-press opens the cell menu
 * (iOS has no contextmenu on long-press), and the tap that follows it is swallowed.
 */
export function useCellPointer({ project, songs, cols, nav, unlockedOnly, swallowUntil, swallowTap, onMenu }: {
  project: Project; songs: Song[]; cols: Column[]; nav: BoardCursor
  unlockedOnly: CellEdits['unlockedOnly']
  swallowUntil: RefObject<number>; swallowTap: () => void
  /** Open the cell menu here, on this cell. */
  onMenu: (menu: { x: number; y: number; songId: string; columnId: string }) => void
}) {
  const setCells = useStore((s) => s.setCells)
  const cycleCell = useStore((s) => s.cycleCell)
  const { cursor, setCursor, anchor, setAnchor, setKbd, inRange } = nav
  const [hovering, setHovering] = useState(false)
  const lastClick = useRef<Pos | null>(null)
  const dragging = useRef<{ start: Pos; x: number; y: number; moved: boolean } | null>(null)

  useEffect(() => {
    const up = () => { dragging.current = null }
    window.addEventListener('mouseup', up)
    return () => window.removeEventListener('mouseup', up)
  }, [])
  const [cellHold] = useState(() => createLongPress())

  const openCellMenu = (r: number, ci: number, x: number, y: number) => {
    // inside a selection the menu acts on the whole selection
    if (!(anchor && inRange(r, ci))) { setCursor({ r, c: ci }); setAnchor(null) }
    onMenu({ x, y, songId: songs[r].id, columnId: cols[ci].id })
  }
  const onCellDown = (e: React.MouseEvent, r: number, c: number) => {
    if (e.button !== 0) return // right-click opens the cell menu
    if (Date.now() < swallowUntil.current) { e.preventDefault(); return }
    e.preventDefault()
    setKbd(false)
    if (e.shiftKey) { setAnchor((a) => a ?? lastClick.current ?? cursor); setCursor({ r, c }); return }
    lastClick.current = { r, c }
    if (e.altKey) {
      const s = songs[r], col = cols[c]
      if (unlockedOnly([{ songId: s.id, columnId: col.id }]).length) setCells(project.id, [{ songId: s.id, columnId: col.id }], stateOf(project, s.id, col.id) === 'na' ? 'next' : 'na')
      setCursor({ r, c }); setAnchor(null); return
    }
    dragging.current = { start: { r, c }, x: e.clientX, y: e.clientY, moved: false }
    setCursor({ r, c }); setAnchor(null)
  }
  const onCellEnter = (e: React.MouseEvent, r: number, c: number) => {
    setHovering(true)
    const d = dragging.current
    if (!d) {
      // follow the pointer, unless a range is selected (keys act on that range)
      if (!anchor) { setKbd(false); setCursor({ r, c }) }
      return
    }
    // small hand jitter across a cell edge is still a click, not a drag
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return
    d.moved = true
    setAnchor(d.start); setCursor({ r, c })
  }
  const onCellUp = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    if (Date.now() < swallowUntil.current) { dragging.current = null; return }
    const d = dragging.current
    if (d && !d.moved && unlockedOnly([{ songId: songs[d.start.r].id, columnId: cols[d.start.c].id }]).length) cycleCell(project.id, songs[d.start.r].id, cols[d.start.c].id)
    dragging.current = null
  }

  /** Touch and right-click handlers for the cell at row `r`, column `ci`. */
  const menuHandlers = (r: number, ci: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return
      const { clientX: x, clientY: y } = e
      cellHold.start(x, y, () => openCellMenu(r, ci, x, y))
    },
    onPointerMove: (e: React.PointerEvent) => cellHold.move(e.clientX, e.clientY),
    onPointerUp: () => { if (cellHold.end()) swallowTap() },
    onPointerCancel: () => cellHold.end(),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      // Android sends contextmenu on a long-press too: one menu, and no tap after it
      if (cellHold.pending) { cellHold.end(); swallowTap() }
      openCellMenu(r, ci, e.clientX, e.clientY)
    },
  })

  return { hovering, setHovering, onCellDown, onCellEnter, onCellUp, menuHandlers }
}
