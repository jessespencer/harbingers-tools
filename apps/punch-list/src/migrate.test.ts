import { describe, expect, it } from 'vitest'
import { migrateProject, migrateProjects, moveSeedArtwork, SCHEMA } from './migrate'
import type { Project } from './types'

/** A project as saved before phases: parts plus old "stage" columns. */
function legacy(): Project {
  return {
    id: 'p1', title: 'Old', artist: '', type: 'ep', accent: '', createdAt: 0,
    columns: [
      { id: 'd', name: 'Drums', kind: 'part' },
      { id: 'mr', name: 'Mix Ready', kind: 'stage' as never },
      { id: 've', name: 'Vox Edit', kind: 'stage' as never },
    ],
    songs: [{ id: 's1', title: 'One', locked: false, notes: '' }],
    cells: { 's1:d': { state: 'done' }, 's1:mr': { state: 'done' }, 's1:ve': { state: 'progress', note: 'tune V2' } },
    events: [],
  }
}

describe('migrating to phases', () => {
  it('drops Mix Ready and its cells, turns other stages into Edit, adds Mix and Master', () => {
    const m = migrateProject(legacy())
    expect(m.columns.map((c) => [c.name, c.kind])).toEqual([['Drums', 'part'], ['Vox Edit', 'edit'], ['Mix', 'mix'], ['Master', 'master']])
    expect(m.cells['s1:mr']).toBeUndefined()
    expect(m.cells['s1:ve']).toEqual({ state: 'progress', note: 'tune V2' })
    expect(m.schema).toBe(SCHEMA)
  })

  it('is deterministic, so two devices migrating at once agree', () => {
    expect(JSON.stringify(migrateProject(legacy()))).toBe(JSON.stringify(migrateProject(legacy())))
  })

  it('leaves migrated projects untouched', () => {
    const once = migrateProject(legacy())
    expect(migrateProject(once)).toBe(once)
    expect(migrateProjects([once]).changed).toBe(false)
  })

  it('does not re-add Mix or Master after someone deletes them', () => {
    const once = migrateProject(legacy())
    const trimmed = { ...once, columns: once.columns.filter((c) => c.kind !== 'master') }
    expect(migrateProject(trimmed).columns.some((c) => c.kind === 'master')).toBe(false)
  })

  it('keeps an existing Mix column instead of adding a second', () => {
    const p = legacy()
    p.columns.push({ id: 'mx', name: 'Mixed', kind: 'mix' })
    expect(migrateProject(p).columns.filter((c) => c.kind === 'mix').map((c) => c.id)).toEqual(['mx'])
  })

  it('puts out-of-order columns back in phase order', () => {
    const once = migrateProject(legacy())
    const shuffled = { ...once, columns: [once.columns[2], ...once.columns.filter((_, i) => i !== 2)] }
    expect(migrateProject(shuffled).columns.map((c) => c.kind)).toEqual(['part', 'edit', 'mix', 'master'])
  })
})

describe('seed artwork from when the app lived at /', () => {
  const project = (artwork?: string) => ({ id: 'p', artwork }) as unknown as Project

  it('points an old /seed/ path at the app under its base', () => {
    expect(moveSeedArtwork(project('/seed/abc.webp'), '/punch-list/').artwork).toBe('/punch-list/seed/abc.webp')
  })

  it('leaves current paths, uploads and missing artwork untouched', () => {
    for (const art of ['/punch-list/seed/abc.webp', '/api/images/123', 'data:image/png;base64,xx', undefined]) {
      const p = project(art)
      expect(moveSeedArtwork(p, '/punch-list/')).toBe(p)
    }
  })

  it('is idempotent', () => {
    const once = moveSeedArtwork(project('/seed/abc.webp'), '/punch-list/')
    expect(moveSeedArtwork(once, '/punch-list/')).toBe(once)
  })
})
