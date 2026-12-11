import { useState } from 'react'
import { useFocusTrap } from '../../useFocusTrap'

export function NoteEditor({ title, initial, onSave, onCancel }: { title: string; initial: string; onSave: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial)
  const trap = useFocusTrap<HTMLDivElement>()
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={onCancel}>
      <div ref={trap} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl bg-[var(--panel)] border border-[var(--line)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-3 toast-pop">
        <div className="text-sm font-semibold">{title}</div>
        <textarea autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="e.g. redo V2 doubles, needs a warmer tone"
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSave(v) }
            if (e.key === 'Escape') onCancel()
          }}
          className="field h-28 resize-none" />
        <div className="text-xs text-[var(--muted)]"><kbd>Enter</kbd> save · <kbd>Shift</kbd>+<kbd>Enter</kbd> newline · <kbd>Esc</kbd> cancel</div>
      </div>
    </div>
  )
}
