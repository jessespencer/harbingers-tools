import { describe, expect, it } from 'vitest'
import { hasExamples, seedProjects, withExamples, withoutExamples } from './seed'
import { migrateProjects } from './migrate'

describe('starter projects', () => {
  it('are already in the current data shape, so loading them migrates nothing', () => {
    expect(migrateProjects(seedProjects()).changed).toBe(false)
  })

  it('point their artwork at files bundled in public/seed', () => {
    const bundled = Object.keys(import.meta.glob('../public/seed/*')).map((f) => f.replace('../public', ''))
    for (const p of seedProjects()) {
      if (!p.artwork) continue
      expect(p.artwork).toMatch(/^\/seed\//)
      expect(bundled).toContain(p.artwork)
    }
  })
})

describe('example toggle', () => {
  const own = { ...seedProjects()[0], id: 'mine', title: 'My record' }

  it('hiding the examples keeps the user’s own projects', () => {
    const shown = [...seedProjects(), own]
    expect(hasExamples(shown)).toBe(true)
    expect(withoutExamples(shown)).toEqual([own])
    expect(hasExamples(withoutExamples(shown))).toBe(false)
  })

  it('showing the examples adds only the missing ones and keeps the user’s projects', () => {
    const partial = [seedProjects()[1], own]
    const shown = withExamples(partial)
    expect(shown.map((p) => p.id).sort()).toEqual([...seedProjects().map((p) => p.id), 'mine'].sort())
    expect(shown.filter((p) => p.id === seedProjects()[1].id)).toHaveLength(1)
  })

  it('no longer includes Breach & Bellow', () => {
    expect(seedProjects().some((p) => p.artist === 'Breach & Bellow')).toBe(false)
  })
})
