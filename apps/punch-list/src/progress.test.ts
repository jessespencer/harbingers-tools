import { describe, expect, it } from 'vitest'
import { phaseSummary, projectDone, projectStatus, projectTally, readyToMix, songDone, songStage, songTally, unlocked } from './progress'
import { cellKey, type CellState, type ColumnKind, type Project } from './types'

/** A one-song project; `cells` maps column name → state ('next' when left out). */
function project(cols: [string, ColumnKind][], cells: Record<string, CellState> = {}, songs = ['A']): Project {
  const columns = cols.map(([name, kind]) => ({ id: name, name, kind }))
  const out: Project['cells'] = {}
  for (const s of songs) for (const [name, state] of Object.entries(cells)) out[cellKey(s, name)] = { state }
  return {
    id: 'p', title: 'P', artist: '', type: 'single', accent: '', createdAt: 0, schema: 2,
    columns, songs: songs.map((id) => ({ id, title: id, locked: false, notes: '' })), cells: out, events: [],
  }
}

const FULL: [string, ColumnKind][] = [['Drums', 'part'], ['Bass', 'part'], ['Vox Edit', 'edit'], ['Mix', 'mix'], ['Master', 'master']]
const song = (p: Project) => p.songs[0]

describe('phase-weighted progress', () => {
  it('counts a fully tracked song as 60%, not 2 of 5 cells', () => {
    const p = project(FULL, { Drums: 'done', Bass: 'done' })
    expect(songTally(p, song(p), 0.5).percent).toBeCloseTo(0.6)
  })

  it('reaches 100% only when every phase is done', () => {
    const p = project(FULL, { Drums: 'done', Bass: 'done', 'Vox Edit': 'done', Mix: 'done' })
    expect(songTally(p, song(p), 0.5).percent).toBeCloseTo(0.9)
    const all = project(FULL, { Drums: 'done', Bass: 'done', 'Vox Edit': 'done', Mix: 'done', Master: 'done' })
    expect(songTally(all, song(all), 0.5).percent).toBeCloseTo(1)
  })

  it('scales the other phases up when a phase has no columns', () => {
    // no edit phase: tracking 0.6 / mix 0.2 / master 0.1 out of 0.9
    const p = project([['Drums', 'part'], ['Mix', 'mix'], ['Master', 'master']], { Drums: 'done' })
    expect(songTally(p, song(p), 0.5).percent).toBeCloseTo(0.6 / 0.9)
  })

  it('leaves a phase out when all its cells are N/A', () => {
    const p = project(FULL, { Drums: 'done', Bass: 'done', 'Vox Edit': 'na' })
    expect(songTally(p, song(p), 0.5).percent).toBeCloseTo(0.6 / 0.9)
  })

  it('gives in-progress cells partial credit within their phase', () => {
    const p = project([['Drums', 'part'], ['Bass', 'part']], { Drums: 'progress' })
    expect(songTally(p, song(p), 0.5).percent).toBeCloseTo(0.25)
  })

  it('keeps raw cell counts', () => {
    const p = project(FULL, { Drums: 'done', Mix: 'progress' })
    const t = projectTally(p, 0.5)
    expect([t.done, t.progress, t.applicable]).toEqual([1, 1, 5])
  })
})

describe('phases unlock in order', () => {
  it('starts in tracking with mix and master locked', () => {
    const p = project(FULL)
    expect(songStage(p, song(p))).toBe(0)
    expect(unlocked(p, song(p), 'part')).toBe(true)
    expect(unlocked(p, song(p), 'mix')).toBe(false)
  })

  it('opens mix once tracking and editing are done, and calls it ready to mix', () => {
    const p = project(FULL, { Drums: 'done', Bass: 'done', 'Vox Edit': 'done' })
    expect(unlocked(p, song(p), 'mix')).toBe(true)
    expect(unlocked(p, song(p), 'master')).toBe(false)
    expect(readyToMix(p, song(p))).toBe(true)
  })

  it('skips a phase that is all N/A', () => {
    const p = project(FULL, { Drums: 'done', Bass: 'done', 'Vox Edit': 'na' })
    expect(songStage(p, song(p))).toBe(2)
  })

  it('marks a song done when master is done', () => {
    const p = project(FULL, { Drums: 'done', Bass: 'done', 'Vox Edit': 'done', Mix: 'done', Master: 'done' })
    expect(songDone(p, song(p))).toBe(true)
    expect(readyToMix(p, song(p))).toBe(false)
    expect(projectDone(p)).toBe(true)
  })

  it('never calls an untouched song done, even with nothing to do', () => {
    const p = project([['Drums', 'part']], { Drums: 'na' })
    expect(songDone(p, song(p))).toBe(false)
  })
})

describe('project status', () => {
  it('reports the phase of the least-advanced song', () => {
    const p = project(FULL, {}, ['A', 'B'])
    p.cells = {
      [cellKey('A', 'Drums')]: { state: 'done' }, [cellKey('A', 'Bass')]: { state: 'done' }, [cellKey('A', 'Vox Edit')]: { state: 'done' },
      [cellKey('B', 'Drums')]: { state: 'done' },
    }
    const s = projectStatus(p)
    expect(s.phase?.name).toBe('Tracking')
    expect(s.finished).toBe(1)
  })

  it('summarises each phase that has columns', () => {
    const p = project([['Drums', 'part'], ['Mix', 'mix']], { Drums: 'done' })
    expect(phaseSummary(p, 0.5).map((x) => [x.phase.did, x.finished])).toEqual([['Tracked', 1], ['Mixed', 0]])
  })
})
