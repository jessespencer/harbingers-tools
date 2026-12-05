import { useEffect, useRef } from 'react'
import { create } from 'zustand'

/**
 * In-app replacement for window.confirm / window.alert, styled like the rest
 * of the app. Call `ask(...)` or `tell(...)` from anywhere; render
 * <DialogHost /> once (App does).
 */

interface DialogRequest {
  title: string
  body?: string
  confirmLabel: string
  /** Omit for a single-button notice. */
  cancelLabel?: string
  danger?: boolean
  resolve: (ok: boolean) => void
}

const useDialog = create<{ current: DialogRequest | null }>(() => ({ current: null }))

/** Ask a yes/no question. Resolves true if confirmed. */
export function ask(opts: { title: string; body?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    useDialog.getState().current?.resolve(false)
    useDialog.setState({ current: { confirmLabel: 'OK', cancelLabel: 'Cancel', ...opts, resolve } })
  })
}

/** Show a notice with a single button. */
export function tell(opts: { title: string; body?: string; confirmLabel?: string }): Promise<void> {
  return new Promise((resolve) => {
    useDialog.getState().current?.resolve(false)
    useDialog.setState({ current: { confirmLabel: 'OK', ...opts, resolve: () => resolve() } })
  })
}

export function DialogHost() {
  const d = useDialog((s) => s.current)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  const close = (ok: boolean) => {
    d?.resolve(ok)
    useDialog.setState({ current: null })
    // focus back to whatever opened it
    const el = opener.current; opener.current = null
    if (el?.isConnected) requestAnimationFrame(() => el.focus({ preventScroll: true }))
  }

  useEffect(() => {
    if (!d) return
    if (!opener.current && !boxRef.current?.contains(document.activeElement)) opener.current = document.activeElement as HTMLElement
    // a destructive dialog starts on Cancel, so a stray Enter doesn't delete
    if (!boxRef.current?.contains(document.activeElement)) (d.danger ? cancelRef.current ?? confirmRef.current : confirmRef.current)?.focus()
    // capture phase, so the board's own shortcuts (Esc = back) don't also fire
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(false) }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); (document.activeElement as HTMLElement | null)?.closest('[data-cancel]') ? close(false) : close(true) }
      else if (e.key === 'Tab') {
        // keep focus on the dialog's buttons
        e.preventDefault(); e.stopImmediatePropagation()
        const btns = [...(boxRef.current?.querySelectorAll<HTMLElement>('button') ?? [])]
        const i = btns.indexOf(document.activeElement as HTMLElement)
        btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length]?.focus()
      }
      else e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  if (!d) return null
  return (
    <div className="fixed inset-0 z-[60] bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={() => close(false)}>
      <div ref={boxRef} role="alertdialog" aria-modal="true" aria-labelledby="dlg-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="toast-pop w-full max-w-sm rounded-xl bg-[var(--panel)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className={`mt-[7px] size-2 rounded-full shrink-0 ${d.danger ? 'bg-[var(--danger)] shadow-[0_0_6px_var(--danger)]' : 'bg-[var(--led-amber)] shadow-[0_0_6px_var(--led-amber)]'}`} />
          <div className="flex flex-col gap-1.5 min-w-0">
            <h2 id="dlg-title" className="text-[15px] font-semibold leading-snug">{d.title}</h2>
            {d.body && <p className="text-sm text-[var(--muted)] leading-relaxed whitespace-pre-line">{d.body}</p>}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          {d.cancelLabel && (
            <button ref={cancelRef} data-cancel onClick={() => close(false)}
              className="h-8 px-3.5 rounded-md text-sm border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]">
              {d.cancelLabel}
            </button>
          )}
          <button ref={confirmRef} onClick={() => close(true)}
            className={`h-8 px-3.5 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${d.danger ? 'bg-[var(--danger)] text-white' : 'bg-[var(--text)] text-[var(--bg)]'}`}>
            {d.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
