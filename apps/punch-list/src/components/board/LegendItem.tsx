import type { CellState } from '../../types'
import { Led } from '../CellView'

export function LegendItem({ state, label }: { state: CellState; label: string }) {
  return <span className="flex items-center gap-2 label !text-[10px] whitespace-nowrap"><span className="w-3 grid place-items-center"><Led state={state} animate={false} /></span>{label}</span>
}
