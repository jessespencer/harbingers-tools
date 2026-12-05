import type { ColumnKind } from './types'

export interface Template {
  id: string
  name: string
  columns: { name: string; kind: ColumnKind }[]
}

const p = (name: string) => ({ name, kind: 'part' as const })
const e = (name: string) => ({ name, kind: 'edit' as const })
/** every template ends the same way: mix, then master */
const finish = [{ name: 'Mix', kind: 'mix' as const }, { name: 'Master', kind: 'master' as const }]

export const TEMPLATES: Template[] = [
  {
    id: 'full',
    name: 'Full production',
    columns: [
      p('Drums'), p('Bass'), p('Piano'), p('Acoustic'), p('Electric'), p('Keys'),
      p('Orchestra'), p('Aux Perc'), p('Effects'), p('Lead Vox'), p('BG Vox'), e('Vox Edit'), ...finish,
    ],
  },
  {
    id: 'band',
    name: 'Rock band',
    columns: [
      p('Drums'), p('Bass'), p('Rhythm Gtr'), p('Lead Gtr'), p('Keys'), p('Aux Perc'),
      p('Lead Vox'), p('BG Vox'), e('Edits'), ...finish,
    ],
  },
  {
    id: 'songwriter',
    name: 'Singer-songwriter',
    columns: [p('Acoustic'), p('Piano'), p('Lead Vox'), p('BG Vox'), p('Strings'), p('Aux Perc'), e('Vox Edit'), ...finish],
  },
  {
    id: 'blank',
    name: 'Blank',
    columns: [...finish],
  },
]
