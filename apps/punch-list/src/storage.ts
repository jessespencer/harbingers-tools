import { create } from 'zustand'
import type { StateStorage } from 'zustand/middleware'

/**
 * localStorage that never throws. When the browser blocks storage (Chrome's
 * "block all cookies"), even reading `localStorage` throws, so the app keeps
 * its data in memory instead. When a save fails (usually the quota: artwork is
 * stored inline in the browser-only build), it flags the problem once, and the
 * flag clears on the next save that works.
 */

/** `full`: a save failed. `blocked`: the browser won't give us storage at all. */
export type StorageProblem = 'full' | 'blocked' | null

export const useStorageProblem = create<{ problem: StorageProblem }>(() => ({ problem: null }))

function openStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null // not a browser (tests)
    localStorage.getItem('punch-list')
    return localStorage
  } catch {
    useStorageProblem.setState({ problem: 'blocked' })
    return null
  }
}

const real = openStorage()
const memory = new Map<string, string>()

export function readItem(key: string): string | null {
  try {
    return real ? real.getItem(key) : memory.get(key) ?? null
  } catch {
    return null
  }
}

/** Write a key; returns false (never throws) when the browser refuses. */
export function writeItem(key: string, value: string): boolean {
  if (!real) { memory.set(key, value); return true }
  try {
    real.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** The store's storage: a failed save latches `full` until one succeeds. */
export const safeStorage: StateStorage = {
  getItem: readItem,
  setItem: (key, value) => {
    const ok = writeItem(key, value)
    const { problem } = useStorageProblem.getState()
    if (!ok && problem !== 'full') useStorageProblem.setState({ problem: 'full' })
    else if (ok && problem === 'full') useStorageProblem.setState({ problem: null })
  },
  removeItem: (key) => {
    memory.delete(key)
    try { real?.removeItem(key) } catch { /* nothing to do */ }
  },
}
