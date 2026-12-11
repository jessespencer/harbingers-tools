import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { IconButton } from './IconButton'
import { useStore } from '../store'
import { useStorageProblem, type StorageProblem } from '../storage'
import { exportBackup } from '../backup'
import { SYNC_ON } from '../sync'
import { ask } from './Dialog'
import { createPausableTimer, type PausableTimer } from '../pausableTimer'

interface Toast {
  id: number
  text: string
  /** Show a green LED, for good news. */
  good?: boolean
  action?: { label: string; run: () => void }
  ms: number
  /** A toast with a key replaces the one already showing with that key. */
  key?: string
  /** Stays until dismissed (no timer), and isn't pushed out by newer toasts. */
  sticky?: boolean
  /** Runs when the Dismiss button is pressed. */
  onClose?: () => void
}

const useToasts = create<{ list: Toast[] }>(() => ({ list: [] }))
let seq = 0

type ToastOptions = Partial<Pick<Toast, 'good' | 'action' | 'ms' | 'key' | 'sticky' | 'onClose'>>

/** Show a toast. Each one runs its own timer; with an Undo it stays a little longer. */
export function toast(text: string, opts: ToastOptions = {}) {
  const t: Toast = { id: ++seq, text, ms: opts.ms ?? (opts.action ? 6000 : 3200), ...opts }
  useToasts.setState((s) => {
    const rest = s.list.filter((x) => !t.key || x.key !== t.key)
    const transient = rest.filter((x) => !x.sticky)
    return { list: [...rest.filter((x) => x.sticky || transient.indexOf(x) >= transient.length - 2), t] }
  })
}
const dismiss = (id: number) => useToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) }))
/** Take down the toast with this key, if it's showing. */
export const dismissToast = (key: string) => useToasts.setState((s) => ({ list: s.list.filter((t) => t.key !== key) }))

const STORAGE_TOAST = 'storage'
const STORAGE_TEXT: Record<Exclude<StorageProblem, null>, string> = {
  full: 'Browser storage is full, so your latest changes aren’t saved. Export a backup to keep them.',
  blocked: 'This browser is blocking storage, so changes won’t be kept after you close the tab. Export a backup to keep them.',
}

/** One sticky warning per storage problem; it goes away once a save works again. */
function showStorageProblem(problem: StorageProblem) {
  if (!problem) { dismissToast(STORAGE_TOAST); return }
  if (problem === 'blocked' && SYNC_ON) return // the server keeps the data
  toast(STORAGE_TEXT[problem], { key: STORAGE_TOAST, sticky: true, action: { label: 'Export backup', run: exportBackup } })
}

/** Undo-able change: do it now, offer Undo in a toast. */
export function withUndo(text: string, undo: () => void) {
  toast(text, { action: { label: 'Undo', run: undo } })
}

export function ToastHost() {
  const list = useToasts((s) => s.list)
  useEffect(() => {
    showStorageProblem(useStorageProblem.getState().problem)
    return useStorageProblem.subscribe((s, prev) => { if (s.problem !== prev.problem) showStorageProblem(s.problem) })
  }, [])
  // the one live region for toasts: each toast is read once, when it's added
  return (
    <div aria-live="polite" aria-relevant="additions" className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[90] flex flex-col items-center gap-2 pointer-events-none w-[min(440px,calc(100vw-2rem))]">
      {list.map((t) => <ToastItem key={t.id} t={t} />)}
    </div>
  )
}

function ToastItem({ t }: { t: Toast }) {
  // the timer pauses while the pointer is over the toast or focus is inside it, so there's time to reach Undo
  const timer = useRef<PausableTimer | null>(null)
  useEffect(() => {
    if (t.sticky) return
    const pt = createPausableTimer(() => dismiss(t.id), t.ms)
    timer.current = pt
    return () => { pt.cancel(); timer.current = null }
  }, [t.id, t.ms, t.sticky])
  return (
    <div
      onPointerEnter={() => timer.current?.hold('pointer')}
      onPointerLeave={() => timer.current?.release('pointer')}
      onFocus={() => timer.current?.hold('focus')}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) timer.current?.release('focus') }}
      className="toast-rise pointer-events-auto panel !bg-[var(--panel-2)] rounded-lg pl-4 pr-1.5 py-1.5 flex items-center gap-3 shadow-[var(--shadow-pop)] max-w-full">
      {t.good && <span className="led led-done shrink-0" />}
      <span className="text-sm py-1.5 min-w-0">{t.text}</span>
      {t.action && (
        <button onClick={() => { t.action!.run(); dismiss(t.id) }}
          className="hit shrink-0 h-8 px-3 rounded-md text-sm font-medium text-[var(--warn-text)] hover:bg-[var(--hover-2)]">
          {t.action.label}
        </button>
      )}
      <IconButton variant="ghost" label="Dismiss" onClick={() => { t.onClose?.(); dismiss(t.id) }}><X size={14} strokeWidth={1.75} /></IconButton>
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
