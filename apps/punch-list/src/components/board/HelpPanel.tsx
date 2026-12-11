import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useFocusTrap } from '../../useFocusTrap'
import { IconButton } from '../IconButton'

export function HelpPanel({ onClose }: { onClose: () => void }) {
  const mouse: [string, string][] = [
    ['Click', 'Cycle Next → In progress → Done'],
    ['Drag / Shift-click', 'Select a range'],
    ['Alt-click', 'Toggle N/A'],
    ['Right-click / hold', 'Cell menu: state, N/A, note'],
    ['Drag song name', 'Reorder songs'],
    ['Drag column name', 'Reorder columns'],
  ]
  const keys: [string[], string][] = [
    [['←', '↑', '→', '↓'], 'Move cursor (Shift selects)'],
    [['h', 'j', 'k', 'l'], 'Move cursor, Vim-style'],
    [['1', '2', '3', '0'], 'Next / In progress / Done / N/A'],
    [['Space'], 'Cycle the cursor cell'],
    [['n'], 'Note on the cursor cell'],
    [['Enter'], 'Open song'],
    [['L'], 'Lock / unlock song'],
    [['⌥', '↑ ↓'], 'Move song up / down'],
    [['/'], 'Filter to songs still needing this column'],
    [['w'], 'Toggle whiteboard style'],
    [['Esc'], 'Clear selection → filter → back'],
  ]
  const trap = useFocusTrap<HTMLDivElement>()
  return (
    <>
      <div className="fixed inset-0 z-30" onMouseDown={onClose} />
      <div ref={trap} role="dialog" aria-label="Keyboard shortcuts" data-board-keys
        className="absolute right-4 md:right-8 bottom-full mb-2 z-40 w-[400px] max-h-[70vh] overflow-auto rounded-xl bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-semibold">Shortcuts</span>
          <IconButton variant="ghost" label="Close" tipKey="Esc" onClick={onClose}><X size={15} strokeWidth={1.75} /></IconButton>
        </div>
        <div className="label mb-2">Mouse</div>
        <div className="grid grid-cols-[132px_1fr] gap-x-4 gap-y-2 text-[13px] mb-5">
          {mouse.map(([k, d]) => <HelpRow key={k} keys={<span className="text-[var(--muted)]">{k}</span>} does={d} />)}
        </div>
        <div className="label mb-2">Keyboard</div>
        <div className="grid grid-cols-[132px_1fr] gap-x-4 gap-y-2 text-[13px]">
          {keys.map(([k, d]) => <HelpRow key={d} keys={<span className="flex flex-wrap gap-0.5">{k.map((x) => <kbd key={x}>{x}</kbd>)}</span>} does={d} />)}
        </div>
      </div>
    </>
  )
}

function HelpRow({ keys, does }: { keys: ReactNode; does: string }) {
  return <><div className="flex items-center">{keys}</div><div className="text-[var(--text)]/85">{does}</div></>
}
