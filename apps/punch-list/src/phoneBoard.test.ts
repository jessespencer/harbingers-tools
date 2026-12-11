import { beforeEach, describe, expect, it } from 'vitest'
import { isWaiting, partCounts, partStateText, partSummary, phaseStats, readPhoneView, songPhaseGroups, songRowLabel, writePhoneView } from './phoneBoard'
import { cellKey, type CellState, type Project } from './types'

/** Two songs, A and B; `cells` maps "song:column" → state ('next' when left out). */
function project(cells: Record<string, CellState> = {}, sections: Project['sections'] = []): Project {
  const out: Project['cells'] = {}
  for (const [k, state] of Object.entries(cells)) { const [s, c] = k.split(':'); out[cellKey(s, c)] = { state } }
  return {
    id: 'p', title: 'P', artist: '', type: 'ep', accent: '', createdAt: 0, schema: 2,
    columns: [
      { id: 'dr', name: 'Drums', kind: 'part' },
      { id: 'bs', name: 'Bass', kind: 'part' },
      { id: 'ed', name: 'Edit', kind: 'edit' },
      { id: 'mx', name: 'Mix', kind: 'mix' },
      { id: 'ms', name: 'Master', kind: 'master' },
      ...(sections?.length ? [{ id: 'tp', name: 'Test pressing', kind: sections[0].id }] : []),
    ],
    sections,
    songs: [{ id: 'A', title: 'If I Knew', locked: false, notes: '' }, { id: 'B', title: 'The Hill', locked: true, notes: '' }],
    cells: out,
    events: [],
  }
}

describe('the phone header stats line', () => {
  it('reads tracking as a weighted % and later phases as songs finished of all', () => {
    const p = project({ 'A:dr': 'done', 'A:bs': 'done', 'B:dr': 'progress' })
    expect(phaseStats(p, 0.5)).toEqual([
      { kind: 'part', label: 'Tracked', value: '63%' },
      { kind: 'edit', label: 'Edited', value: '0/2' },
      { kind: 'mix', label: 'Mixed', value: '0/2' },
      { kind: 'master', label: 'Mastered', value: '0/2' },
    ])
  })

  it('includes a section of the project’s own, in board order', () => {
    const p = project({}, [{ id: 'vinyl', name: 'Vinyl', after: 'master' }])
    expect(phaseStats(p, 0.5).map((s) => s.label)).toEqual(['Tracked', 'Edited', 'Mixed', 'Mastered', 'Vinyl'])
  })
})

describe('per-part counts', () => {
  it('counts the songs still needing each part, leaving out done and N/A', () => {
    const p = project({ 'A:dr': 'done', 'B:dr': 'na', 'A:bs': 'progress' })
    const n = partCounts(p)
    expect(n.dr).toBe(0)
    expect(n.bs).toBe(2)
  })

  it('summarises a part as done of the songs it applies to', () => {
    const p = project({ 'A:bs': 'done', 'B:bs': 'na' })
    expect(partSummary(p, p.columns[1])).toBe('Bass · 1 of 1 done')
    expect(partSummary(p, p.columns[0])).toBe('Drums · 0 of 2 done')
  })
})

describe('what a part row says', () => {
  it('uses the legend’s words for each state', () => {
    expect(partStateText('next', false)).toBe('Next up')
    expect(partStateText('progress', false)).toBe('In progress')
    expect(partStateText('done', false)).toBe('Done')
    expect(partStateText('na', false)).toBe('N/A')
  })

  it('says Waiting for an untouched cell whose phase has not opened yet', () => {
    const p = project({ 'A:dr': 'done' })
    const [a] = p.songs
    expect(isWaiting(p, a, p.columns[3], 'next')).toBe(true) // mix waits for tracking
    expect(isWaiting(p, a, p.columns[1], 'next')).toBe(false) // tracking is open
    expect(isWaiting(p, a, p.columns[3], 'progress')).toBe(false) // already started
    expect(partStateText('next', true)).toBe('Waiting')
  })
})

describe('a song’s parts grouped by phase', () => {
  it('groups columns by section with done of those that apply', () => {
    const p = project({ 'A:dr': 'done', 'A:bs': 'na' }, [{ id: 'vinyl', name: 'Vinyl', after: 'part' }])
    const g = songPhaseGroups(p, p.songs[0])
    expect(g.map((x) => [x.phase.name, x.columns.map((c) => c.name), x.done, x.total])).toEqual([
      ['Tracking', ['Drums', 'Bass'], 1, 1],
      ['Vinyl', ['Test pressing'], 0, 1],
      ['Edit', ['Edit'], 0, 1],
      ['Mix', ['Mix'], 0, 1],
      ['Master', ['Master'], 0, 1],
    ])
  })
})

describe('a song row’s accessible name', () => {
  it('carries the title, %, parts done and the lock', () => {
    const p = project()
    expect(songRowLabel(p.songs[1], 0.25, { done: 1, applicable: 5, finished: false, ready: false })).toBe('The Hill, 25%, 1 of 5 parts done, locked')
    expect(songRowLabel(p.songs[0], 1, { done: 5, applicable: 5, finished: true, ready: false })).toBe('If I Knew, done, 100%, 5 of 5 parts done')
    expect(songRowLabel(p.songs[0], 0.7, { done: 3, applicable: 5, finished: false, ready: true })).toBe('If I Knew, ready to mix, 70%, 3 of 5 parts done')
  })
})

describe('the remembered phone view', () => {
  beforeEach(() => writePhoneView('song'))
  it('starts on By song and remembers the last pick', () => {
    expect(readPhoneView()).toBe('song')
    writePhoneView('grid')
    expect(readPhoneView()).toBe('grid')
    writePhoneView('part')
    expect(readPhoneView()).toBe('part')
  })
})
