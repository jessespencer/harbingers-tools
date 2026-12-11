import { describe, expect, it } from 'vitest'
import { readBackupFile, validateData } from './data'
import { migrateProjects } from './migrate'
import { lastActive } from './progress'
import { readSavedData } from './components/ErrorBoundary'

const project = (over: Record<string, unknown> = {}) => ({
  id: 'p', title: 'Night Drive', artist: 'Harbingers', type: 'ep', accent: '#f80', createdAt: 1, schema: 2,
  columns: [{ id: 'd', name: 'Drums', kind: 'part' }],
  songs: [{ id: 's', title: 'Intro', locked: false, notes: '' }],
  cells: { 's:d': { state: 'done' } },
  events: [],
  ...over,
})
const data = (...projects: unknown[]) => ({ projects, inProgressWeight: 0.5 })
const backupFile = (b: unknown) => new File([JSON.stringify(b)], 'backup.json', { type: 'application/json' })

describe('validateData', () => {
  it('accepts a complete project unchanged', () => {
    const v = validateData(data(project()))
    expect(v.ok && v.data.projects[0]).toEqual(project())
  })

  it('defaults a missing artist to empty, so the dashboard can still read it', () => {
    const { artist: _, ...noArtist } = project()
    const v = validateData(data(noArtist))
    if (!v.ok) throw new Error(v.reason)
    const p = migrateProjects(v.data.projects).projects[0]
    expect(p.artist).toBe('')
    expect(() => p.artist.trim()).not.toThrow()
    expect(() => lastActive(p)).not.toThrow()
  })

  it('fills in other safe defaults: type, accent, createdAt, events, song flags, column kind', () => {
    const v = validateData(data(project({
      type: 'boxset', accent: undefined, createdAt: 'yesterday', events: undefined,
      songs: [{ id: 's', title: 'Intro' }], columns: [{ id: 'd', name: 'Drums' }],
    })))
    if (!v.ok) throw new Error(v.reason)
    const p = v.data.projects[0]
    expect(p.type).toBe('album')
    expect(p.accent).toBe('')
    expect(typeof p.createdAt).toBe('number')
    expect(p.events).toEqual([])
    expect(p.songs[0]).toEqual({ id: 's', title: 'Intro', locked: false, notes: '' })
    expect(p.columns[0].kind).toBe('part')
  })

  it('drops cells with an unknown state instead of keeping them', () => {
    const v = validateData(data(project({ cells: { 's:d': { state: 'maybe' }, 's:x': null } })))
    expect(v.ok && v.data.projects[0].cells).toEqual({})
  })

  it('rejects a project whose cells are null, naming the project', () => {
    const v = validateData(data(project({ cells: null })))
    expect(v).toEqual({ ok: false, reason: '“Night Drive” in the file has no cells.' })
  })

  it('rejects a project with a damaged song or column, or no title', () => {
    expect(validateData(data(project({ songs: [{ id: 's' }] }))).ok).toBe(false)
    expect(validateData(data(project({ columns: [{ id: 'd', name: 3 }] }))).ok).toBe(false)
    expect(validateData(data(project({ columns: null }))).ok).toBe(false)
    const v = validateData(data(project(), project({ title: undefined })))
    expect(v).toEqual({ ok: false, reason: 'Project 2 in the file has no title.' })
  })

  it('drops server-hosted artwork when sync is off', () => {
    const v = validateData(data(project({ artwork: '/api/images/abc' })), false)
    expect(v.ok && 'artwork' in v.data.projects[0]).toBe(false)
  })

  it('keeps server-hosted artwork when sync is on, and inline artwork either way', () => {
    const synced = validateData(data(project({ artwork: '/api/images/abc' })), true)
    expect(synced.ok && synced.data.projects[0].artwork).toBe('/api/images/abc')
    const inline = validateData(data(project({ artwork: 'data:image/webp;base64,AAAA' })), false)
    expect(inline.ok && inline.data.projects[0].artwork).toBe('data:image/webp;base64,AAAA')
  })
})

describe('readBackupFile', () => {
  it('says a backup with no schema may be damaged, not that it is newer', async () => {
    const r = await readBackupFile(backupFile({ app: 'punch-list', data: data(project()) }))
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.reason).toMatch(/no version number/)
      expect(r.reason).not.toMatch(/newer/)
    }
  })

  it('says a backup with a higher schema is from a newer version', async () => {
    const r = await readBackupFile(backupFile({ app: 'punch-list', schema: 2, data: data(project()) }))
    expect(!r.ok && r.reason).toBe('This backup is from a newer version of Punch List (schema 2).')
  })

  it('passes the sync setting through to validation', async () => {
    const r = await readBackupFile(backupFile({ app: 'punch-list', schema: 1, data: data(project({ artwork: '/api/images/x' })) }), false)
    expect(r.ok && r.data.projects[0].artwork).toBeUndefined()
  })
})

describe('error boundary rescue download', () => {
  it('reads the raw saved string', () => {
    expect(readSavedData({ getItem: (k) => (k === 'punch-list' ? '{"state":1}' : null) })).toBe('{"state":1}')
  })

  it('returns null instead of throwing when storage is blocked', () => {
    expect(readSavedData({ getItem: () => { throw new Error('SecurityError') } })).toBeNull()
  })
})
