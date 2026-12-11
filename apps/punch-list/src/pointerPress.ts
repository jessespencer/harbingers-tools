/** Hold this long on touch before a song or column drag starts, so a swipe still scrolls. */
export const TOUCH_HOLD_MS = 350
/** Hold this long on a cell (touch) to open the cell menu. */
export const LONG_PRESS_MS = 500
/** A finger that wanders further than this before the hold completes is scrolling. */
export const TOUCH_SLOP = 8
/** Movement along the drag axis before an armed press becomes a drag (mouse jitter). */
export const DRAG_START = 6

interface PointerLike { clientX: number; clientY: number; pointerId: number; pointerType: string }

/** A press on a drag handle (song row header, column name). */
export interface Press {
  x: number; y: number; pointerId: number
  touch: boolean
  /** Mouse and pen are armed at once; touch only after a still hold of TOUCH_HOLD_MS. */
  armed: boolean
  moved: boolean
}

export const newPress = (e: PointerLike): Press => {
  const touch = e.pointerType === 'touch'
  return { x: e.clientX, y: e.clientY, pointerId: e.pointerId, touch, armed: !touch, moved: false }
}

/** What a pointermove means for a press: keep waiting, drop it (a scroll, a lost button), or drag. */
export function pressMove(p: Press, e: PointerLike & { buttons: number }, axis: 'x' | 'y'): 'wait' | 'cancel' | 'drag' {
  if (e.pointerId !== p.pointerId) return 'wait'
  // the button came up somewhere we never heard about (outside the window)
  if (!p.touch && e.buttons === 0) return 'cancel'
  const dx = e.clientX - p.x, dy = e.clientY - p.y
  if (!p.armed) return Math.hypot(dx, dy) > TOUCH_SLOP ? 'cancel' : 'wait'
  if (!p.moved && Math.abs(axis === 'x' ? dx : dy) < DRAG_START) return 'wait'
  return 'drag'
}

/**
 * A long-press timer: `start` on pointerdown, `move` on pointermove (moving past
 * the slop gives up), `end` on pointerup/pointercancel. `end` says whether the
 * long-press fired, so the tap that follows can be swallowed.
 */
export function createLongPress({ delay = LONG_PRESS_MS, slop = TOUCH_SLOP } = {}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let origin: { x: number; y: number } | null = null
  let fired = false
  const stop = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    origin = null
  }
  return {
    start(x: number, y: number, onFire: () => void) {
      stop()
      fired = false
      origin = { x, y }
      timer = setTimeout(() => { stop(); fired = true; onFire() }, delay)
    },
    move(x: number, y: number) {
      if (origin && Math.hypot(x - origin.x, y - origin.y) > slop) stop()
    },
    end() {
      const f = fired
      stop()
      fired = false
      return f
    },
    get pending() { return timer !== undefined },
  }
}
