import { ChevronLeft, ChevronRight, Pencil, X } from 'lucide-react'
import type { Column } from '../../types'
import { InlineInput } from './InlineInput'

export function ColumnHeader({ col, whiteboard, active, hot, renaming, canLeft, canRight, onFilter, onRename, onStartRename, onMove, onDelete }: {
  col: Column; whiteboard: boolean; active: boolean; hot: boolean; renaming: boolean
  /** Whether the column has a neighbour in its own section on that side (columns only move within their section). */
  canLeft: boolean; canRight: boolean
  onFilter: () => void; onRename: (n: string) => void; onStartRename: () => void; onMove: (d: number) => void; onDelete: () => void
}) {
  if (renaming) {
    return <div className={`${whiteboard ? 'h-32' : 'h-16'} flex items-end pb-2 px-1`}><InlineInput initial={col.name} onSubmit={onRename} onCancel={() => onRename(col.name)} small /></div>
  }
  return (
    <div className={`group relative ${whiteboard ? 'h-32' : 'h-16'} ${!whiteboard && hot ? 'bg-[var(--hover)]' : ''}`}>
      <button onClick={onFilter} onDoubleClick={onStartRename} data-tip="Click: songs still needing this · Drag: reorder · Double-click: rename"
        className={whiteboard
          ? `absolute bottom-2 left-1/2 origin-bottom-left -rotate-[58deg] whitespace-nowrap font-marker text-[15px] uppercase ${active ? 'text-[var(--wb-active)]' : hot ? 'text-[var(--wb-blue)]' : 'text-[var(--wb-ink)]/80'}`
          : `absolute inset-0 flex items-end justify-center pb-3 select-none active:cursor-grabbing`}>
        {whiteboard ? col.name : (
          <span className={`font-mono text-[11.5px] leading-[1.25] uppercase tracking-[0.08em] text-center px-1 transition-colors ${active ? 'text-[var(--warn-text)]' : hot ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}>
            {col.name}
          </span>
        )}
      </button>
      <div data-col-tools className={`absolute top-0.5 inset-x-0 hidden group-hover:flex justify-center gap-1 text-[9px] ${whiteboard ? 'text-[var(--wb-ink)]/60' : 'text-[var(--muted)]'}`}>
        {canLeft && <button className="p-0.5 rounded hover:text-[var(--text)]" data-tip="Move left" aria-label="Move column left" onClick={() => onMove(-1)}><ChevronLeft size={12} strokeWidth={2} /></button>}
        <button className="p-0.5 rounded hover:text-[var(--text)]" data-tip="Rename" aria-label={`Rename ${col.name}`} onClick={onStartRename}><Pencil size={11} strokeWidth={2} /></button>
        <button className="p-0.5 rounded hover:text-[var(--danger-text)]" data-tip="Delete column" aria-label="Delete column" onClick={onDelete}><X size={12} strokeWidth={2} /></button>
        {canRight && <button className="p-0.5 rounded hover:text-[var(--text)]" data-tip="Move right" aria-label="Move column right" onClick={() => onMove(1)}><ChevronRight size={12} strokeWidth={2} /></button>}
      </div>
    </div>
  )
}
