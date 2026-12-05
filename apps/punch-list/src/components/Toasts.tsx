import { X } from 'lucide-react'
import { useEffect } from 'react'
import { create } from 'zustand'
import { IconButton } from './IconButton'
import { useStore } from '../store'
import { ask } from './Dialog'

interface Toast {
  id: number
  text: string
  /** Show a green LED, for good news. */
  good?: boolean
  action?: { label: string; run: () => void }
  ms: number
}

const useToasts = create<{ list: Toast[] }>(() => ({ list: [] }))
let seq = 0

/** Show a toast. Each one runs its own timer; with an Undo it stays a little longer. */
export function toast(text: string, opts: { good?: boolean; action?: Toast['action']; ms?: number } = {}) {
  const t: Toast = { id: ++seq, text, ms: opts.ms ?? (opts.action ? 6000 : 3200), ...opts }
  useToasts.setState((s) => ({ list: [...s.list.slice(-2), t] }))
}
const dismiss = (id: number) => useToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) }))

/** Undo-able change: do it now, offer Undo in a toast. */
export function withUndo(text: string, undo: () => void) {
  toast(text, { action: { label: 'Undo', run: undo } })
}

export function ToastHost() {
  const list = useToasts((s) => s.list)
  return (
    <div aria-live="polite" className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[90] flex flex-col items-center gap-2 pointer-events-none w-[min(440px,calc(100vw-2rem))]">
      {list.map((t) => <ToastItem key={t.id} t={t} />)}
    </div>
  )
}

function ToastItem({ t }: { t: Toast }) {
  useEffect(() => {
    const timer = setTimeout(() => dismiss(t.id), t.ms)
    return () => clearTimeout(timer)
  }, [t.id, t.ms])
  return (
    <div role="status" className="toast-rise pointer-events-auto panel !bg-[var(--panel-2)] rounded-lg pl-4 pr-1.5 py-1.5 flex items-center gap-3 shadow-[var(--shadow-pop)] max-w-full">
      {t.good && <span className="led led-done shrink-0" />}
      <span className="text-sm py-1.5 min-w-0">{t.text}</span>
      {t.action && (
        <button onClick={() => { t.action!.run(); dismiss(t.id) }}
          className="hit shrink-0 h-8 px-3 rounded-md text-sm font-medium text-[var(--warn-text)] hover:bg-[var(--hover-2)]">
          {t.action.label}
        </button>
      )}
      <IconButton variant="ghost" label="Dismiss" onClick={() => dismiss(t.id)}><X size={14} strokeWidth={1.75} /></IconButton>
    </div>
  )
}

/**
 * Delete something after asking first: a red confirm dialog, then the change,
 * with Undo in a toast as a second chance.
 */
export async function confirmDelete(opts: { projectId: string; title: string; body: string; done: string }, change: () => void) {
  const ok = await ask({ title: opts.title, body: opts.body, confirmLabel: 'Delete', danger: true })
  if (ok) undoable(opts.projectId, opts.done, change)
  return ok
}

/**
 * Make a change to one project that can be undone: snapshot the project, do it,
 * and offer Undo, which puts the snapshot back (at its old place in the list).
 */
export function undoable(projectId: string, text: string, change: () => void) {
  const { projects } = useStore.getState()
  const index = projects.findIndex((p) => p.id === projectId)
  const before = projects[index]
  change()
  if (before) withUndo(text, () => useStore.getState().restoreProject(before, index))
}
