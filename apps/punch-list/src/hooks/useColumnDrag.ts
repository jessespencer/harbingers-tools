import { useEffect, useRef, useState, type RefObject } from 'react'
import { newPress, pressMove, TOUCH_HOLD_MS, type Press } from '../pointerPress'
import { useStore } from '../store'

/** Where a dragged column will land, and `x` for the drop line (relative to the table). */
type ColDrop = { id: string; after: boolean; x: number }

/**
 * Drag a column by its name to reorder, within its own phase. Same press rules as songs:
 * touch arms after a still hold, `pointercancel` drops the press.
 */
export function useColumnDrag(projectId: string, tableRef: RefObject<HTMLElement | null>, swallowTap: () => void) {
  const placeColumn = useStore((s) => s.placeColumn)
  const [dragColId, setDragColId] = useState<string | null>(null)
  const [colDrop, setColDrop] = useState<ColDrop | null>(null)
  const colPress = useRef<(Press & { id: string }) | null>(null)
  const colDropRef = useRef<ColDrop | null>(null)
  // set after a drag (or a touch hold): the column name's click that follows is swallowed
  const suppressColClick = useRef(false)

  const pressColumn = (e: React.PointerEvent, id: string) => {
    const p = { ...newPress(e), id }
    colPress.current = p
    if (p.touch) setTimeout(() => { if (colPress.current === p) { p.armed = true; setDragColId(id) } }, TOUCH_HOLD_MS)
  }

  useEffect(() => {
    const target = (x: number, kind: string) => {
      const heads = [...document.querySelectorAll<HTMLElement>(`[data-col-head][data-col-kind="${kind}"]`)]
      const box = tableRef.current?.getBoundingClientRect()
      if (!heads.length || !box) return null
      const at = (el: HTMLElement, after: boolean) => {
        const b = el.getBoundingClientRect()
        return { id: el.dataset.colHead!, after, x: (after ? b.right : b.left) - box.left }
      }
      for (const el of heads) {
        const b = el.getBoundingClientRect()
        if (x < b.right) return at(el, x > b.left + b.width / 2)
      }
      return at(heads[heads.length - 1], true)
    }
    const reset = () => {
      colPress.current = null
      colDropRef.current = null
      setColDrop(null)
      setDragColId(null)
    }
    const move = (e: PointerEvent) => {
      const p = colPress.current
      if (!p) return
      const step = pressMove(p, e, 'x')
      if (step === 'cancel') return reset()
      if (step === 'wait') return
      p.moved = true
      setDragColId(p.id)
      const kind = document.querySelector<HTMLElement>(`[data-col-head="${p.id}"]`)?.dataset.colKind ?? 'part'
      colDropRef.current = target(e.clientX, kind)
      setColDrop(colDropRef.current)
    }
    const up = (e: PointerEvent) => {
      const p = colPress.current
      if (p && e.pointerId !== p.pointerId) return
      if (p?.moved) {
        const d = colDropRef.current
        if (d) placeColumn(projectId, p.id, d.id, d.after)
      }
      if (p?.moved || (p?.touch && p.armed)) {
        suppressColClick.current = true
        setTimeout(() => { suppressColClick.current = false }, 0)
        if (p.touch) swallowTap()
      }
      reset()
    }
    const cancel = (e: PointerEvent) => { if (colPress.current?.pointerId === e.pointerId) reset() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [projectId, placeColumn, tableRef, swallowTap])

  return { dragColId, colDrop, pressColumn, colPress, suppressColClick }
}
