import { afterEach, describe, expect, it, vi } from 'vitest'

// Each test loads the store fresh against a stand-in localStorage.
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'localStorage')
  vi.resetModules()
})

function fakeStorage(opts: { full?: () => boolean } = {}) {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (opts.full?.()) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      data.set(k, v)
    },
    removeItem: (k: string) => { data.delete(k) },
    data,
  }
}

describe('blocked storage', () => {
  it('still lets the store load and work in memory', async () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('Access is denied for this document.', 'SecurityError') },
    })
    const { useStore, hadSavedData } = await import('./store')
    const { useStorageProblem } = await import('./storage')
    expect(hadSavedData).toBe(false)
    expect(useStorageProblem.getState().problem).toBe('blocked')
    const before = useStore.getState().projects.length
    useStore.getState().deleteProject(useStore.getState().projects[0].id)
    expect(useStore.getState().projects).toHaveLength(before - 1)
  })
})

describe('full storage', () => {
  it('warns once, without throwing out of the action, until a save works again', async () => {
    let full = false
    const fake = fakeStorage({ full: () => full })
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: fake })
    const { useStore } = await import('./store')
    const { useStorageProblem } = await import('./storage')
    const warnings: string[] = []
    useStorageProblem.subscribe((s, prev) => { if (s.problem !== prev.problem && s.problem) warnings.push(s.problem) })

    full = true
    const id = useStore.getState().projects[0].id
    for (const title of ['A', 'Ab', 'Abc']) {
      expect(() => useStore.getState().updateProject(id, { title })).not.toThrow()
    }
    expect(useStore.getState().projects[0].title).toBe('Abc') // the change still shows
    expect(warnings).toEqual(['full'])

    full = false
    useStore.getState().updateProject(id, { title: 'Saved' })
    expect(useStorageProblem.getState().problem).toBeNull()
    expect(fake.data.get('punch-list')).toContain('Saved')

    full = true
    useStore.getState().updateProject(id, { title: 'Again' })
    expect(warnings).toEqual(['full', 'full'])
  })
})
