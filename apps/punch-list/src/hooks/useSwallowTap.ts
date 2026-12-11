import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { Press } from '../pointerPress'

/**
 * After a touch hold (a drag, or the cell menu), the browser still sends its compatibility
 * mouse events and a click on lift: `swallow()` marks the next 400ms so those get ignored.
 */
export function useSwallowTap() {
  const until = useRef(0)
  const swallow = useCallback(() => { until.current = Date.now() + 400 }, [])
  return { until, swallow }
}

/**
 * Touch: once a hold has armed a drag, the finger moves the song or column, not the page;
 * after a hold, the browser's own click (and mouse events) on lift are swallowed.
 */
export function useTouchDragGuard(
  tableRef: RefObject<HTMLElement | null>,
  songPress: RefObject<Press | null>,
  colPress: RefObject<Press | null>,
  swallowUntil: RefObject<number>,
) {
  useEffect(() => {
    const el = tableRef.current
    if (!el) return
    const onMove = (e: TouchEvent) => {
      const p = songPress.current ?? colPress.current
      if (p?.touch && p.armed && e.cancelable) e.preventDefault()
    }
    const onEnd = (e: TouchEvent) => {
      if (Date.now() < swallowUntil.current && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd, { passive: false })
    return () => { el.removeEventListener('touchmove', onMove); el.removeEventListener('touchend', onEnd) }
  }, [tableRef, songPress, colPress, swallowUntil])
}
