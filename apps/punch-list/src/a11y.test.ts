import { describe, expect, it } from 'vitest'
import { cellChangeAnnouncement, cellLabel } from './a11y'

const song = { title: 'If I Knew', locked: false }
const drums = { name: 'Drums' }

describe('cellLabel', () => {
  it('names the song, the column and the state', () => {
    expect(cellLabel(song, drums, { state: 'done' })).toBe('If I Knew, Drums: Done')
  })

  it('reads a cell with no entry as Next up', () => {
    expect(cellLabel(song, drums, undefined)).toBe('If I Knew, Drums: Next up')
  })

  it('names in progress and N/A the way the legend does', () => {
    expect(cellLabel(song, drums, { state: 'progress' })).toBe('If I Knew, Drums: In progress')
    expect(cellLabel(song, drums, { state: 'na' })).toBe('If I Knew, Drums: N/A')
  })

  it('adds the note, then locked, then waiting', () => {
    expect(cellLabel({ ...song, locked: true }, drums, { state: 'next', note: 'redo V2 ' }, { waiting: true }))
      .toBe('If I Knew, Drums: Next up, note: redo V2, locked, waiting')
  })

  it('leaves out a blank note', () => {
    expect(cellLabel(song, drums, { state: 'done', note: '  ' })).toBe('If I Knew, Drums: Done')
  })
})

describe('cellChangeAnnouncement', () => {
  it('names the song and column for one cell', () => {
    expect(cellChangeAnnouncement([{ song: 'If I Knew', column: 'Drums' }], 'done')).toBe('If I Knew, Drums set to Done')
  })

  it('names the column and counts the cells when they share a column', () => {
    const changed = ['A', 'B', 'C'].map((s) => ({ song: s, column: 'Drums' }))
    expect(cellChangeAnnouncement(changed, 'done')).toBe('Drums set to Done for 3 cells')
  })

  it('just counts the cells across several columns', () => {
    const changed = [{ song: 'A', column: 'Drums' }, { song: 'A', column: 'Bass' }]
    expect(cellChangeAnnouncement(changed, 'progress')).toBe('2 cells set to In progress')
  })

  it('says how many locked cells were skipped', () => {
    expect(cellChangeAnnouncement([{ song: 'A', column: 'Drums' }], 'na', 2)).toBe('A, Drums set to N/A, 2 locked cells skipped')
    expect(cellChangeAnnouncement([], 'done', 1)).toBe('1 locked cell skipped')
  })

  it('says nothing when nothing changed', () => {
    expect(cellChangeAnnouncement([], 'done')).toBe('')
  })
})
