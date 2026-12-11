import { Check, Pencil } from 'lucide-react'
import { useRef } from 'react'
import type { CellState } from '../../types'
import { Led } from '../CellView'
import { useMenuKeys } from '../Menu'

const MENU_ITEMS: { state: CellState; label: string; key: string }[] = [
  { state: 'next', label: 'Next up', key: '1' },
  { state: 'progress', label: 'In progress', key: '2' },
  { state: 'done', label: 'Done', key: '3' },
  { state: 'na', label: 'N/A: not on this song', key: '0' },
]

export function CellMenu({ x, y, count, current, hasNote, onSet, onNote, onClose }: {
  x: number; y: number; count: number; current: CellState; hasNote: boolean
  onSet: (s: CellState) => void; onNote: () => void; onClose: () => void
}) {
  // keep the menu on screen
  const W = 236, H = 232
  const left = Math.min(x, window.innerWidth - W - 8)
  const top = Math.min(y, window.innerHeight - H - 8)
  const ref = useRef<HTMLDivElement>(null)
  const onKeyDown = useMenuKeys(ref, onClose)
  return (
    <div className="fixed inset-0 z-50" onMouseDown={onClose} onContextMenu={(e) => {
      e.preventDefault()
      // a touch long-press that opened this menu can send its own contextmenu here: keep the menu
      if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') onClose()
    }}>
      <div ref={ref} role="menu" aria-label="Cell" data-board-keys onKeyDown={onKeyDown} onMouseDown={(e) => e.stopPropagation()}
        className="absolute rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5"
        style={{ left, top, width: W }}>
        {count > 1 && <div className="label !text-[9.5px] px-2.5 pt-1 pb-1.5">{count} cells</div>}
        {MENU_ITEMS.map((it) => {
          const on = count === 1 && current === it.state
          return (
            <button key={it.state} role="menuitem" onClick={() => onSet(it.state)}
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-left text-[13.5px] hover:bg-[var(--hover-2)] ${on ? 'text-[var(--text)]' : 'text-[var(--text)]/85'}`}>
              <span className="w-4 grid place-items-center"><Led state={it.state} animate={false} /></span>
              <span className="flex-1">{it.label}</span>
              {on ? <Check size={14} strokeWidth={2.25} className="text-[var(--ok-text)]" aria-label="Current" /> : <kbd>{it.key}</kbd>}
            </button>
          )
        })}
        {count === 1 && (
          <>
            <div className="my-1.5 border-t border-[var(--line)]" />
            <button role="menuitem" onClick={onNote}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-left text-[13.5px] text-[var(--text)]/85 hover:bg-[var(--hover-2)]">
              <span className="w-4 grid place-items-center text-[var(--muted)]"><Pencil size={13} strokeWidth={1.75} /></span>
              <span className="flex-1">{hasNote ? 'Edit note…' : 'Add note…'}</span>
              <kbd>n</kbd>
            </button>
          </>
        )}
      </div>
    </div>
  )
}
