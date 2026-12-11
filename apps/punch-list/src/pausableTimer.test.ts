import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPausableTimer } from './pausableTimer'

describe('pausable toast timer', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('fires once after its time when nothing holds it', () => {
    const fire = vi.fn()
    createPausableTimer(fire, 6000)
    vi.advanceTimersByTime(5999)
    expect(fire).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fire).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(10000)
    expect(fire).toHaveBeenCalledTimes(1)
  })

  it('stops counting while held and resumes with the time that was left', () => {
    const fire = vi.fn()
    const t = createPausableTimer(fire, 6000)
    vi.advanceTimersByTime(4000)
    t.hold('pointer')
    expect(t.remaining()).toBe(2000)
    vi.advanceTimersByTime(60000)
    expect(fire).not.toHaveBeenCalled()
    t.release('pointer')
    vi.advanceTimersByTime(1999)
    expect(fire).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fire).toHaveBeenCalledTimes(1)
  })

  it('stays paused until every reason is released', () => {
    const fire = vi.fn()
    const t = createPausableTimer(fire, 3000)
    t.hold('pointer')
    t.hold('focus')
    t.release('pointer')
    vi.advanceTimersByTime(10000)
    expect(fire).not.toHaveBeenCalled()
    t.release('focus')
    vi.advanceTimersByTime(3000)
    expect(fire).toHaveBeenCalledTimes(1)
  })

  it('ignores a release for a reason that was never held', () => {
    const fire = vi.fn()
    const t = createPausableTimer(fire, 3000)
    vi.advanceTimersByTime(1000)
    t.release('focus')
    vi.advanceTimersByTime(2000)
    expect(fire).toHaveBeenCalledTimes(1)
  })

  it('never fires once cancelled, even if released after', () => {
    const fire = vi.fn()
    const t = createPausableTimer(fire, 3000)
    t.hold('pointer')
    t.cancel()
    t.release('pointer')
    vi.advanceTimersByTime(10000)
    expect(fire).not.toHaveBeenCalled()
  })
})
