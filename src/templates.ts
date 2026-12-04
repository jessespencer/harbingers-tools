import type { ColumnKind } from './types'

export interface Template {
  id: string
  name: string
  columns: { name: string; kind: ColumnKind }[]
}

const p = (name: string) => ({ name, kind: 'part' as const })
const s = (name: string) => ({ name, kind: 'stage' as const })

export const TEMPLATES: Template[] = [
  {
    id: 'full',
    name: 'Full production',
    columns: [
      p('Drums'), p('Bass'), p('Piano'), p('Acoustic Gtr'), p('Electric Gtr'), p('Keys'),
      p('Orchestra'), p('Aux Perc'), p('Effects'), p('Lead Vox'), p('BG Vox'), s('Vox Edit'), s('Mix Ready'),
    ],
  },
  {
    id: 'band',
    name: 'Rock band',
    columns: [
      p('Drums'), p('Bass'), p('Rhythm Gtr'), p('Lead Gtr'), p('Keys'), p('Aux Perc'),
      p('Lead Vox'), p('BG Vox'), s('Edits'), s('Mix Ready'),
    ],
  },
  {
    id: 'songwriter',
    name: 'Singer-songwriter',
    columns: [p('Acoustic Gtr'), p('Piano'), p('Lead Vox'), p('BG Vox'), p('Strings'), p('Aux Perc'), s('Vox Edit'), s('Mix Ready')],
  },
  {
    id: 'blank',
    name: 'Blank',
    columns: [s('Mix Ready')],
  },
]
