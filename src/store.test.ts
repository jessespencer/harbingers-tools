import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from './store'
import { cellKey, type Project } from './types'

function project(): Project {
  return {
    id: 'p', title: 'P', artist: '', type: 'ep', accent: '', createdAt: 0, schema: 2,
    columns: [{ id: 'd', name: 'Drums', kind: 'part' }],
    songs: [
      { id: 'a', title: 'Locked one', locked: true, notes: '' },
      { id: 'b', title: 'Open one', locked: false, notes: '' },
    ],
    cells: { [cellKey('a', 'd')]: { state: 'done' } },
    events: [],
  }
}
const state = (song: string) => useStore.getState().projects[0].cells[cellKey(song, 'd')]?.state ?? 'next'

describe('locked songs', () => {
  beforeEach(() => useStore.setState({ projects: [project()] }))

  it('ignore clicks that would change a cell', () => {
    useStore.getState().cycleCell('p', 'a', 'd')
    expect(state('a')).toBe('done')
    expect(useStore.getState().projects[0].events).toHaveLength(0)
  })

  it('are skipped when a selection spans locked and unlocked songs', () => {
    useStore.getState().setCells('p', [{ songId: 'a', columnId: 'd' }, { songId: 'b', columnId: 'd' }], 'progress')
    expect(state('a')).toBe('done')
    expect(state('b')).toBe('progress')
  })

  it('can be changed again once unlocked', () => {
    useStore.getState().updateSong('p', 'a', { locked: false })
    useStore.getState().setCells('p', [{ songId: 'a', columnId: 'd' }], 'next')
    expect(state('a')).toBe('next')
  })
})
