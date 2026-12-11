import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'

export interface Pos { r: number; c: number }

/**
 * The board's cursor cell, the selection anchor (Shift / drag) and keyboard mode.
 * Keeps the cursor in bounds, and moves DOM focus to it after a keyboard move (roving focus).
 */
export function useBoardCursor(rows: number, cols: number, tableRef: RefObject<HTMLElement | null>) {
  const [cursor, setCursor] = useState<Pos>({ r: 0, c: 0 })
  const [anchor, setAnchor] = useState<Pos | null>(null)
  // keyboard mode shows the cursor box; in mouse mode the highlight just follows the pointer
  const [kbd, setKbd] = useState(false)
  // set by the arrow keys: move DOM focus to the new cursor cell so a screen reader reads it
  const focusCursor = useRef(false)

  // keep cursor in bounds
  useEffect(() => {
    setCursor((p) => ({ r: Math.min(p.r, Math.max(rows - 1, 0)), c: Math.min(p.c, Math.max(cols - 1, 0)) }))
  }, [rows, cols])

  // roving focus: only a cursor move from the keyboard takes focus, never page load or the mouse
  useEffect(() => {
    if (!focusCursor.current) return
    focusCursor.current = false
    tableRef.current?.querySelector<HTMLElement>(`[data-cell="${cursor.r}:${cursor.c}"]`)?.focus()
  }, [cursor, tableRef])

  const range = useMemo(() => {
    const a = anchor ?? cursor
    return { r0: Math.min(a.r, cursor.r), r1: Math.max(a.r, cursor.r), c0: Math.min(a.c, cursor.c), c1: Math.max(a.c, cursor.c) }
  }, [anchor, cursor])
  const inRange = (r: number, c: number) => r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1

  return { cursor, setCursor, anchor, setAnchor, kbd, setKbd, focusCursor, range, inRange }
}

export type BoardCursor = ReturnType<typeof useBoardCursor>
