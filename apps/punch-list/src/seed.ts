import { nanoid } from 'nanoid'
import { SCHEMA } from './migrate'
import { cellKey, type CellState, type ColumnKind, type Project, type ProjectType } from './types'

// Made-up demo projects, shown on a brand-new device until it syncs.
// D = done, P = in progress, N = next up, X = n/a
const SHEET_COLUMNS: [string, ColumnKind][] = [
  ['Drums', 'part'], ['Percussion', 'part'], ['Bass', 'part'], ['Acoustic', 'part'], ['Electric', 'part'],
  ['Piano', 'part'], ['Synth', 'part'], ['Orchestra', 'part'], ['VOX', 'part'], ['BGVs', 'part'],
  ['Mix', 'mix'], ['Master', 'master'],
]

const CODE: Record<string, CellState> = { D: 'done', P: 'progress', N: 'next', X: 'na' }

const SHEET: { title: string; artist: string; type: ProjectType; accent: string; songs: [string, string][] }[] = [
  {
    title: 'Paper Lanterns', artist: 'The Night Ferries', type: 'album', accent: '#38bdf8',
    songs: [
      ['Harbour Lights', 'DDDXDDDXPDNN'],
      ['Low Tide', 'DPDXNPDXNXNN'],
      ['Satellite Town', 'DDDDDDDDDDDP'],
      ['Weathervane', 'PNNXNPNXNXNN'],
      ['Long Way Round', 'NNNNNNNNNNNN'],
      ['Paper Lanterns', 'DNNDNDDDNXNN'],
    ],
  },
  {
    title: 'Northern Static', artist: 'The Night Ferries', type: 'ep', accent: '#22c55e',
    songs: [
      ['Radio Silence', 'DDDDXDDDDDDD'],
      ['Copper Wire', 'NNDNNDDDPDNN'],
      ['Cold Front', 'DDNDXDDDPDNN'],
    ],
  },
  {
    title: 'Slow Burn', artist: 'Mara Wilde', type: 'single', accent: '#f59e0b',
    songs: [['Slow Burn', 'PPDNNDXPXPNN']],
  },
]

export function seedProjects(): Project[] {
  return SHEET.map((p, i) => {
    const columns = SHEET_COLUMNS.map(([name, kind]) => ({ id: nanoid(8), name, kind }))
    const songs = p.songs.map(([title]) => ({ id: nanoid(8), title, locked: false, notes: '' }))
    const cells: Project['cells'] = {}
    p.songs.forEach(([, codes], si) => {
      codes.split('').forEach((c, ci) => {
        const state = CODE[c]
        if (state !== 'next') cells[cellKey(songs[si].id, columns[ci].id)] = { state }
      })
    })
    return {
      id: nanoid(10), title: p.title, artist: p.artist, type: p.type, accent: p.accent, schema: SCHEMA,
      createdAt: Date.now() - (SHEET.length - i) * 1000, columns, songs, cells, events: [],
    }
  })
}
