/**
 * A one-shot timer that can be held for any number of reasons at once (pointer
 * over it, focus inside it). It only counts down while nothing holds it, and a
 * release picks up with the time that was left.
 */
export interface PausableTimer {
  hold(reason: string): void
  release(reason: string): void
  cancel(): void
  /** Milliseconds left, as of now. */
  remaining(): number
}

export function createPausableTimer(fire: () => void, ms: number, now: () => number = Date.now): PausableTimer {
  const holds = new Set<string>()
  let left = ms
  let startedAt = 0
  let handle: ReturnType<typeof setTimeout> | undefined
  let done = false

  const start = () => {
    if (done || handle !== undefined || holds.size) return
    startedAt = now()
    handle = setTimeout(() => { handle = undefined; done = true; fire() }, Math.max(0, left))
  }
  const stop = () => {
    if (handle === undefined) return
    clearTimeout(handle)
    handle = undefined
    left = Math.max(0, left - (now() - startedAt))
  }
  start()

  return {
    hold(reason) { holds.add(reason); stop() },
    release(reason) { if (holds.delete(reason)) start() },
    cancel() { stop(); done = true },
    remaining: () => (handle === undefined ? left : Math.max(0, left - (now() - startedAt))),
  }
}
