import { beforeEach, describe, expect, it } from 'vitest'
import { migrateProject } from './migrate'
import { phasesOf, songStage, songTally } from './progress'
import { useStore } from './store'
import { cellKey, type Project } from './types'

function project(): Project {
  return {
    id: 'p', title: 'P', artist: '', type: 'single', accent: '', createdAt: 0, schema: 2,
    columns: [
      { id: 'd', name: 'Drums', kind: 'part' },
      { id: 'b', name: 'BGVs', kind: 'part' },
      { id: 'mx', name: 'Mix', kind: 'mix' },
      { id: 'ms', name: 'Master', kind: 'master' },
    ],
    songs: [{ id: 's', title: 'S', locked: false, notes: '' }],
    cells: {},
    events: [],
  }
}
const p0 = () => useStore.getState().projects[0]
const names = () => p0().columns.map((c) => c.name)

describe('sections of a project’s own', () => {
  beforeEach(() => useStore.setState({ projects: [project()] }))

  it('slot in right after the section they were placed after', () => {
    useStore.getState().addSection('p', 'Vinyl', 'master', ['Test pressing'])
    useStore.getState().addSection('p', 'Video', 'part', ['Shoot', 'Edit cut'])
    expect(phasesOf(p0()).map((ph) => ph.name)).toEqual(['Tracking', 'Video', 'Edit', 'Mix', 'Master', 'Vinyl'])
    expect(names()).toEqual(['Drums', 'BGVs', 'Shoot', 'Edit cut', 'Mix', 'Master', 'Test pressing'])
  })

  it('take new columns at their own end, like the built-in phases', () => {
    useStore.getState().addSection('p', 'Vinyl', 'master', ['Test pressing'])
    const vinyl = p0().sections![0].id
    useStore.getState().addColumn('p', 'Banjo', 'part')
    useStore.getState().addColumn('p', 'Lacquer', vinyl)
    expect(names()).toEqual(['Drums', 'BGVs', 'Banjo', 'Mix', 'Master', 'Test pressing', 'Lacquer'])
  })

  it('go away with their last column, and the sections after them close up', () => {
    useStore.getState().addSection('p', 'Vinyl', 'master', ['Test pressing'])
    const vinyl = p0().sections![0].id
    useStore.getState().addSection('p', 'Release', vinyl, ['Upload'])
    useStore.getState().deleteColumn('p', p0().columns.find((c) => c.name === 'Test pressing')!.id)
    expect(p0().sections!.map((s) => [s.name, s.after])).toEqual([['Release', 'master']])
    expect(phasesOf(p0()).map((ph) => ph.name)).toEqual(['Tracking', 'Edit', 'Mix', 'Master', 'Release'])
  })

  it('count toward progress and open up in order', () => {
    useStore.getState().addSection('p', 'Vinyl', 'master', ['Test pressing'])
    const p = p0()
    const done = Object.fromEntries(['d', 'b', 'mx', 'ms'].map((c) => [cellKey('s', c), { state: 'done' as const }]))
    const finished = { ...p, cells: done }
    expect(songStage(finished, finished.songs[0])).toBe(phasesOf(p).findIndex((ph) => ph.name === 'Vinyl'))
    expect(songTally(finished, finished.songs[0], 0.5).percent).toBeLessThan(1)
  })

  it('survive migration with their columns in place', () => {
    useStore.getState().addSection('p', 'Vinyl', 'part', ['Test pressing'])
    const m = migrateProject(p0())
    expect(m.columns.map((c) => c.name)).toEqual(['Drums', 'BGVs', 'Test pressing', 'Mix', 'Master'])
    expect(m.columns[2].kind).toBe(p0().sections![0].id)
  })
})
