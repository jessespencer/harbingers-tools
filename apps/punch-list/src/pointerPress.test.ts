import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLongPress, LONG_PRESS_MS, newPress, pressMove } from './pointerPress'

const ptr = (pointerType: string, clientX = 100, clientY = 100, buttons = 1, pointerId = 1) => ({ pointerType, clientX, clientY, buttons, pointerId })

describe('press on a drag handle', () => {
  it('arms a mouse press at once and starts dragging after 6px along the axis', () => {
    const p = newPress(ptr('mouse'))
    expect(p.armed).toBe(true)
    expect(pressMove(p, ptr('mouse', 100, 104), 'y')).toBe('wait')
    expect(pressMove(p, ptr('mouse', 100, 107), 'y')).toBe('drag')
  })

  it('only counts movement along the drag axis for a mouse', () => {
    const p = newPress(ptr('mouse'))
    expect(pressMove(p, ptr('mouse', 140, 102), 'y')).toBe('wait')
    expect(pressMove(p, ptr('mouse', 107, 100), 'x')).toBe('drag')
  })

  it('drops a mouse press whose button was released out of sight', () => {
    const p = newPress(ptr('mouse'))
    expect(pressMove(p, ptr('mouse', 100, 140, 0), 'y')).toBe('cancel')
  })

  it('does not arm a touch press until held, and a swipe before then is a scroll', () => {
    const p = newPress(ptr('touch'))
    expect(p.armed).toBe(false)
    expect(pressMove(p, ptr('touch', 100, 105), 'y')).toBe('wait')
    expect(pressMove(p, ptr('touch', 100, 120), 'y')).toBe('cancel')
  })

  it('drags a touch press once it has been armed by a hold', () => {
    const p = newPress(ptr('touch'))
    p.armed = true
    expect(pressMove(p, ptr('touch', 100, 130), 'y')).toBe('drag')
  })

  it('ignores moves from another pointer', () => {
    const p = newPress(ptr('touch'))
    expect(pressMove(p, { ...ptr('touch', 100, 300), pointerId: 2 }, 'y')).toBe('wait')
  })
})

describe('long-press', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('fires after the delay when the finger stays still, and says so on lift', () => {
    const lp = createLongPress()
    const onFire = vi.fn()
    lp.start(10, 10, onFire)
    lp.move(13, 12)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(onFire).toHaveBeenCalledOnce()
    expect(lp.end()).toBe(true)
    // the next tap starts clean
    expect(lp.end()).toBe(false)
  })

  it('does not fire if lifted early (a tap)', () => {
    const lp = createLongPress()
    const onFire = vi.fn()
    lp.start(10, 10, onFire)
    vi.advanceTimersByTime(LONG_PRESS_MS - 100)
    expect(lp.end()).toBe(false)
    vi.advanceTimersByTime(500)
    expect(onFire).not.toHaveBeenCalled()
  })

  it('gives up when the finger moves past the slop (a scroll)', () => {
    const lp = createLongPress()
    const onFire = vi.fn()
    lp.start(10, 10, onFire)
    lp.move(10, 30)
    expect(lp.pending).toBe(false)
    vi.advanceTimersByTime(LONG_PRESS_MS * 2)
    expect(onFire).not.toHaveBeenCalled()
  })

  it('gives up on pointercancel', () => {
    const lp = createLongPress()
    const onFire = vi.fn()
    lp.start(10, 10, onFire)
    lp.end()
    vi.advanceTimersByTime(LONG_PRESS_MS * 2)
    expect(onFire).not.toHaveBeenCalled()
  })
})
