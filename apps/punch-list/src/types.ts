export type CellState = 'next' | 'progress' | 'done' | 'na'
/** The four built-in phases: tracking (parts), edit, mix and master. */
export type BuiltinKind = 'part' | 'edit' | 'mix' | 'master'
/** Which section a column belongs to: a built-in phase, or the id of one of the project's own sections. */
export type ColumnKind = string

/** A section the user added (Vinyl, Video…). It sits right after the section named by `after`. */
export interface Section {
  id: string
  name: string
  after: ColumnKind
}
export type ProjectType = 'single' | 'ep' | 'album'

export interface Column {
  id: string
  name: string
  kind: ColumnKind
}

export interface Song {
  id: string
  title: string
  locked: boolean
  notes: string
}

export interface Cell {
  state: CellState
  note?: string
}

export interface CellEvent {
  songId: string
  columnId: string
  from: CellState
  to: CellState
  at: number
}

export interface Project {
  id: string
  title: string
  artist: string
  type: ProjectType
  accent: string
  /** Where the finished record lives (Spotify, Bandcamp…), once it's out. */
  releaseUrl?: string
  /** Data version; see migrate.ts. */
  schema?: number
  /** Release year, if set. Sorting falls back to the year it was created. */
  year?: number
  /** Cover image URL (served by the sync server), if one was added. */
  artwork?: string
  createdAt: number
  columns: Column[]
  /** The project's own sections, on top of the four built-in phases. */
  sections?: Section[]
  songs: Song[]
  /** keyed by `${songId}:${columnId}`; missing = 'next' */
  cells: Record<string, Cell>
  events: CellEvent[]
}

export interface Settings {
  inProgressWeight: number
  boardStyle: 'clean' | 'whiteboard'
  theme?: ThemePref
  /** Home page layout, per device. */
  dashboardView?: 'rows' | 'tiles'
  /** What the home page previews each project by, per device. */
  dashboardPreview?: 'status' | 'artwork'
  /** Home page sections: one per artist, or one list. */
  dashboardGroup?: DashboardGroup
  /** Home page order, inside each artist when grouped. ('artist' is the old grouped setting.) */
  dashboardSort?: DashboardSort | 'artist'
}

export type DashboardGroup = 'artist' | 'none'
export type DashboardSort = 'recent' | 'az' | 'year' | 'left' | 'done'

export const cellKey = (songId: string, columnId: string) => `${songId}:${columnId}`

export const STATE_ORDER: CellState[] = ['next', 'progress', 'done']

export const STATE_LABEL: Record<CellState, string> = {
  next: 'Next up',
  progress: 'In progress',
  done: 'Done',
  na: 'N/A',
}

/** Light, dark, or follow the OS. */
export type ThemePref = 'system' | 'light' | 'dark'
