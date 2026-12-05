import { describe, expect, it } from 'vitest'
import { seedProjects } from './seed'
import { TEMPLATES } from './templates'

describe('demo projects', () => {
  it('use the same tracking columns, in the same order, as the Full production template', () => {
    const full = TEMPLATES.find((t) => t.id === 'full')!.columns.filter((c) => c.kind === 'part').map((c) => c.name)
    for (const p of seedProjects()) {
      expect(p.columns.filter((c) => c.kind === 'part').map((c) => c.name)).toEqual(full)
    }
  })
})
