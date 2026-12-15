import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import { seedProjects } from './seed'
import { TEMPLATES } from './templates'
import { migrateProjects, SCHEMA } from './migrate'
import { phaseIndex } from './progress'
import { readItem, safeStorage } from './storage'
import type { AppData } from './data'
import { cellKey, STATE_ORDER, type CellState, type ColumnKind, type Project, type ProjectType, type Settings } from './types'

const MAX_EVENTS = 5000

/** Whether this browser had saved data before this page load (false on a brand-new device). */
export const hadSavedData = readItem('punch-list') !== null

/** Set when this load migrated saved data: sync writes the new shape back once. */
let migratedOnLoad = false
export const takeMigratedOnLoad = () => { const m = migratedOnLoad; migratedOnLoad = false; return m }

interface NewProjectInput {
  title: string
  artist: string
  type: ProjectType
  templateId: string
  songTitles: string[]
  accent: string
  year?: number
}

interface State {
  projects: Project[]
  settings: Settings
  createProject: (input: NewProjectInput) => string
  updateProject: (id: string, patch: Partial<Pick<Project, 'title' | 'artist' | 'type' | 'accent' | 'artwork' | 'year' | 'releaseUrl'>>) => void
  deleteProject: (id: string) => void
  /** Put a project back as it was (Undo), at its old place in the list. */
  restoreProject: (project: Project, index: number) => void
  setCells: (projectId: string, targets: { songId: string; columnId: string }[], state: CellState) => void
  cycleCell: (projectId: string, songId: string, columnId: string) => void
  setNote: (projectId: string, songId: string, columnId: string, note: string) => void
  addSong: (projectId: string, title: string) => void
  updateSong: (projectId: string, songId: string, patch: Partial<{ title: string; notes: string; locked: boolean }>) => void
  deleteSong: (projectId: string, songId: string) => void
  moveSong: (projectId: string, songId: string, delta: number) => void
  /** Drop a song just before (or after) another song. */
  placeSong: (projectId: string, songId: string, targetId: string, after: boolean) => void
  addColumn: (projectId: string, name: string, kind: ColumnKind) => void
  /** A new section of the project's own, placed after `after`, with its first columns. */
  addSection: (projectId: string, name: string, after: ColumnKind, columns: string[]) => void
  renameColumn: (projectId: string, columnId: string, name: string) => void
  deleteColumn: (projectId: string, columnId: string) => void
  moveColumn: (projectId: string, columnId: string, delta: number) => void
  /** Drop a column next to another of the same kind (parts stay with parts, stages with stages). */
  placeColumn: (projectId: string, columnId: string, targetId: string, after: boolean) => void
  updateSettings: (patch: Partial<Settings>) => void
  /** Replace all projects (and the shared settings) wholesale: import and sync use this. */
  replaceData: (data: AppData) => void
}

/** The synced/exported slice of the store. */
export const selectData = (s: { projects: Project[]; settings: Settings }): AppData => ({
  projects: s.projects,
  inProgressWeight: s.settings.inProgressWeight,
})

const mapProject = (projects: Project[], id: string, fn: (p: Project) => Project) =>
  projects.map((p) => (p.id === id ? fn(p) : p))

function move<T>(arr: T[], index: number, delta: number): T[] {
  const to = index + delta
  if (index < 0 || to < 0 || to >= arr.length) return arr
  const next = arr.slice()
  const [item] = next.splice(index, 1)
  next.splice(to, 0, item)
  return next
}

/** Drop the cells (and, for a column, the history) that belong to a deleted song or column. */
function pruneCells(p: Project, gone: { songId?: string; columnId?: string }): Pick<Project, 'cells' | 'events'> {
  const cells = Object.fromEntries(Object.entries(p.cells).filter(([k]) => {
    const [songId, columnId] = k.split(':')
    return songId !== gone.songId && columnId !== gone.columnId
  }))
  const events = gone.columnId ? p.events.filter((e) => e.columnId !== gone.columnId) : p.events
  return { cells, events }
}

function applyStates(p: Project, targets: { songId: string; columnId: string }[], to: CellState): Project {
  const cells = { ...p.cells }
  const events = p.events.slice()
  // a locked song is signed off: its cells don't change until it's unlocked
  const locked = new Set(p.songs.filter((s) => s.locked).map((s) => s.id))
  for (const { songId, columnId } of targets) {
    if (locked.has(songId)) continue
    const k = cellKey(songId, columnId)
    const from = cells[k]?.state ?? 'next'
    if (from === to) continue
    cells[k] = { ...cells[k], state: to }
    events.push({ songId, columnId, from, to, at: Date.now() })
  }
  return { ...p, cells, events: events.slice(-MAX_EVENTS) }
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      // the public build starts empty (the examples are one click away);
      // the Pi build shows the examples on a brand-new device until it syncs
      projects: import.meta.env.VITE_SYNC === 'off' ? [] : seedProjects(),
      settings: { inProgressWeight: 0.5, boardStyle: 'clean', theme: 'system' },

      createProject: ({ title, artist, type, templateId, songTitles, accent, year }) => {
        const tpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0]
        const id = nanoid(10)
        const project: Project = {
          id, title, artist, type, accent, year, schema: SCHEMA, createdAt: Date.now(),
          columns: tpl.columns.map((c) => ({ id: nanoid(8), ...c })),
          songs: songTitles.map((t) => ({ id: nanoid(8), title: t, locked: false, notes: '' })),
          cells: {}, events: [],
        }
        set((s) => ({ projects: [...s.projects, project] }))
        return id
      },
      updateProject: (id, patch) => set((s) => ({ projects: mapProject(s.projects, id, (p) => ({ ...p, ...patch })) })),
      deleteProject: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
      restoreProject: (project, index) => set((s) => {
        const rest = s.projects.filter((p) => p.id !== project.id)
        rest.splice(Math.min(index, rest.length), 0, project)
        return { projects: rest }
      }),

      setCells: (projectId, targets, state) =>
        set((s) => ({ projects: mapProject(s.projects, projectId, (p) => applyStates(p, targets, state)) })),
      cycleCell: (projectId, songId, columnId) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            const cur = p.cells[cellKey(songId, columnId)]?.state ?? 'next'
            const i = STATE_ORDER.indexOf(cur)
            const next = i === -1 ? 'next' : STATE_ORDER[(i + 1) % STATE_ORDER.length]
            return applyStates(p, [{ songId, columnId }], next)
          }),
        })),
      setNote: (projectId, songId, columnId, note) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            const k = cellKey(songId, columnId)
            const cell = p.cells[k] ?? { state: 'next' as const }
            return { ...p, cells: { ...p.cells, [k]: { ...cell, note: note.trim() || undefined } } }
          }),
        })),

      addSong: (projectId, title) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => ({
            ...p, songs: [...p.songs, { id: nanoid(8), title, locked: false, notes: '' }],
          })),
        })),
      updateSong: (projectId, songId, patch) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => ({
            ...p, songs: p.songs.map((x) => (x.id === songId ? { ...x, ...patch } : x)),
          })),
        })),
      deleteSong: (projectId, songId) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => ({
            ...p, songs: p.songs.filter((x) => x.id !== songId), ...pruneCells(p, { songId }),
          })),
        })),
      moveSong: (projectId, songId, delta) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => ({
            ...p, songs: move(p.songs, p.songs.findIndex((x) => x.id === songId), delta),
          })),
        })),

      placeSong: (projectId, songId, targetId, after) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            if (songId === targetId) return p
            const song = p.songs.find((x) => x.id === songId)
            if (!song) return p
            const rest = p.songs.filter((x) => x.id !== songId)
            const at = rest.findIndex((x) => x.id === targetId)
            if (at === -1) return p
            rest.splice(after ? at + 1 : at, 0, song)
            return { ...p, songs: rest }
          }),
        })),

      addColumn: (projectId, name, kind) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            const col = { id: nanoid(8), name, kind }
            // at the end of its own phase, so phases stay in order
            let after = -1
            p.columns.forEach((c, i) => { if (phaseIndex(p, c.kind) <= phaseIndex(p, kind)) after = i })
            const columns = p.columns.slice()
            columns.splice(after + 1, 0, col)
            return { ...p, columns }
          }),
        })),
      addSection: (projectId, name, after, names) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            const section = { id: `sec-${nanoid(8)}`, name, after }
            const withSection = { ...p, sections: [...(p.sections ?? []), section] }
            // its columns go after every column of the sections before it
            const at = phaseIndex(withSection, section.id)
            let last = -1
            p.columns.forEach((c, i) => { if (phaseIndex(withSection, c.kind) < at) last = i })
            const columns = p.columns.slice()
            columns.splice(last + 1, 0, ...names.map((n) => ({ id: nanoid(8), name: n, kind: section.id })))
            return { ...withSection, columns }
          }),
        })),
      renameColumn: (projectId, columnId, name) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => ({
            ...p, columns: p.columns.map((c) => (c.id === columnId ? { ...c, name } : c)),
          })),
        })),
      deleteColumn: (projectId, columnId) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            const columns = p.columns.filter((c) => c.id !== columnId)
            const pruned = pruneCells(p, { columnId })
            // a section of the project's own goes when its last column does; the ones after it close up
            const gone = (p.sections ?? []).find((sec) => !columns.some((c) => c.kind === sec.id))
            if (!gone) return { ...p, ...pruned, columns }
            const sections = p.sections!.filter((sec) => sec !== gone).map((sec) => (sec.after === gone.id ? { ...sec, after: gone.after } : sec))
            return { ...p, ...pruned, columns, sections }
          }),
        })),
      moveColumn: (projectId, columnId, delta) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            // only within its own phase
            const i = p.columns.findIndex((c) => c.id === columnId)
            if (p.columns[i + delta]?.kind !== p.columns[i]?.kind) return p
            return { ...p, columns: move(p.columns, i, delta) }
          }),
        })),

      placeColumn: (projectId, columnId, targetId, after) =>
        set((s) => ({
          projects: mapProject(s.projects, projectId, (p) => {
            if (columnId === targetId) return p
            const col = p.columns.find((c) => c.id === columnId)
            const target = p.columns.find((c) => c.id === targetId)
            if (!col || !target || col.kind !== target.kind) return p
            const rest = p.columns.filter((c) => c.id !== columnId)
            const at = rest.findIndex((c) => c.id === targetId)
            rest.splice(after ? at + 1 : at, 0, col)
            return { ...p, columns: rest }
          }),
        })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      replaceData: (data) => set((s) => ({ projects: migrateProjects(data.projects).projects, settings: { ...s.settings, inProgressWeight: data.inProgressWeight } })),
    }),
    {
      name: 'punch-list', version: 2,
      // never throws: blocked storage runs in memory, a full one raises one warning (see storage.ts)
      storage: createJSONStorage(() => safeStorage),
      // saved data from before phases: migrate it the same way synced data is
      migrate: (state) => {
        const s = state as { projects?: Project[] }
        if (!s.projects) return s as never
        const m = migrateProjects(s.projects)
        if (m.changed) migratedOnLoad = true
        return { ...s, projects: m.projects } as never
      },
    },
  ),
)
