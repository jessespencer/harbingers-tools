import { describe, expect, it } from 'vitest'
import { seedProjects } from './seed'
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
