import { useEffect, useRef, useState } from 'react'
import { newPress, pressMove, TOUCH_HOLD_MS, type Press } from '../pointerPress'
import { useStore } from '../store'

type Drop = { id: string; after: boolean }

/** Where a song dragged to this height would land: before or after the row under it. */
const dropTarget = (y: number): Drop | null => {
  const rows = [...document.querySelectorAll<HTMLElement>('[data-song-row]')]
  for (const el of rows) {
    const b = el.getBoundingClientRect()
    if (y < b.bottom) return { id: el.dataset.songRow!, after: y > b.top + b.height / 2 }
  }
  const last = rows[rows.length - 1]
  return last ? { id: last.dataset.songRow!, after: true } : null
}

/**
 * Drag a song by its row header to reorder (pointer-based, so it works with mouse, trackpad and touch).
 * On touch a press only arms after a still hold (TOUCH_HOLD_MS), so a swipe on a row header still scrolls;
 * `pointercancel` (the browser took the gesture) drops the press.
 */
export function useSongDrag(projectId: string, swallowTap: () => void) {
  const placeSong = useStore((s) => s.placeSong)
  const [dragSongId, setDragSongId] = useState<string | null>(null)
  const [dropAt, setDropAt] = useState<Drop | null>(null)
  const songPress = useRef<(Press & { id: string }) | null>(null)
  // set after a drag (or a touch hold): the row header's click that follows is swallowed
  const suppressClick = useRef(false)
  const dropRef = useRef<Drop | null>(null)

  const pressSong = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return
    const p = { ...newPress(e), id }
    songPress.current = p
    if (p.touch) setTimeout(() => { if (songPress.current === p) { p.armed = true; setDragSongId(id) } }, TOUCH_HOLD_MS)
  }

  useEffect(() => {
    const reset = () => {
      songPress.current = null
      dropRef.current = null
      setDropAt(null)
      setDragSongId(null)
    }
    const move = (e: PointerEvent) => {
      const p = songPress.current
      if (!p) return
      const step = pressMove(p, e, 'y')
      if (step === 'cancel') return reset()
      if (step === 'wait') return
      p.moved = true
      setDragSongId(p.id)
      dropRef.current = dropTarget(e.clientY)
      setDropAt(dropRef.current)
    }
    const up = (e: PointerEvent) => {
      const p = songPress.current
      if (p && e.pointerId !== p.pointerId) return
      if (p?.moved) {
        const d = dropRef.current
        if (d) placeSong(projectId, p.id, d.id, d.after)
      }
      if (p?.moved || (p?.touch && p.armed)) {
        // swallow the click that follows this pointerup, but only that one
        suppressClick.current = true
        setTimeout(() => { suppressClick.current = false }, 0)
        if (p.touch) swallowTap()
      }
      reset()
    }
    // the browser took the gesture (a scroll): drop the press, place nothing
    const cancel = (e: PointerEvent) => { if (songPress.current?.pointerId === e.pointerId) reset() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [projectId, placeSong, swallowTap])

  return { dragSongId, dropAt, pressSong, songPress, suppressClick }
}
