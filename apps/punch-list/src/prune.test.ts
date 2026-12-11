import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from './store'
import { cellKey, type Project } from './types'

function project(): Project {
  return {
    id: 'p', title: 'P', artist: '', type: 'ep', accent: '', createdAt: 0, schema: 2,
    columns: [{ id: 'd', name: 'Drums', kind: 'part' }, { id: 'b', name: 'Bass', kind: 'part' }],
    songs: [
      { id: 's1', title: 'One', locked: false, notes: '' },
      { id: 's2', title: 'Two', locked: false, notes: '' },
    ],
    cells: {
      [cellKey('s1', 'd')]: { state: 'done' },
      [cellKey('s1', 'b')]: { state: 'progress', note: 'redo' },
      [cellKey('s2', 'd')]: { state: 'done' },
      [cellKey('s2', 'b')]: { state: 'na' },
    },
    events: [
      { songId: 's1', columnId: 'd', from: 'next', to: 'done', at: 1 },
      { songId: 's2', columnId: 'b', from: 'next', to: 'na', at: 2 },
    ],
  }
}
const current = () => useStore.getState().projects[0]
/** What Undo does (see `undoable` in Toasts.tsx): put the snapshot back. */
const undo = (snapshot: Project) => useStore.getState().restoreProject(snapshot, 0)

describe('deleting', () => {
  beforeEach(() => useStore.setState({ projects: [project()] }))

  it('a song drops its cells, and Undo brings them back', () => {
    const before = current()
    useStore.getState().deleteSong('p', 's1')
    expect(Object.keys(current().cells).sort()).toEqual([cellKey('s2', 'b'), cellKey('s2', 'd')])
    undo(before)
    expect(current()).toEqual(project())
  })

  it('a column drops its cells and its history, and Undo brings them back', () => {
    const before = current()
    useStore.getState().deleteColumn('p', 'd')
    expect(Object.keys(current().cells).sort()).toEqual([cellKey('s1', 'b'), cellKey('s2', 'b')])
    expect(current().events).toEqual([{ songId: 's2', columnId: 'b', from: 'next', to: 'na', at: 2 }])
    undo(before)
    expect(current()).toEqual(project())
  })
})
