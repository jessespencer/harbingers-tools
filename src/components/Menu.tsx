import { useEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { IconButton } from './IconButton'

/**
 * Keyboard for an open menu: focuses the first item, ↑/↓ (wrapping), Home/End,
 * Esc or Tab closes. Keys it handles don't reach the board's own shortcuts.
 */
export function useMenuKeys(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [ref])
  return (e: KeyboardEvent) => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => { e.preventDefault(); e.stopPropagation(); items[(n + items.length) % items.length]?.focus() }
    switch (e.key) {
      case 'ArrowDown': return go(i + 1)
      case 'ArrowUp': return go(i < 0 ? -1 : i - 1)
      case 'Home': return go(0)
      case 'End': return go(-1)
      case 'Escape': case 'Tab': e.preventDefault(); e.stopPropagation(); onClose(); return
      case 'Enter': case ' ': e.stopPropagation(); return // the focused button handles it
    }
  }
}

/** A `···`-style icon button that opens a menu below it. Focus goes back to the button on close. */
export function Menu({ label, icon, width = 'w-52', children }: {
  label: string; icon: ReactNode; width?: string
  /** Menu items; call `close` before an item's action. */
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  return (
    <div className="relative">
      <IconButton ref={trigger} label={label} active={open} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {icon}
      </IconButton>
      {open && <MenuPanel label={label} width={width} onClose={close}>{children(close)}</MenuPanel>}
    </div>
  )
}

function MenuPanel({ label, width, onClose, children }: { label: string; width: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const onKeyDown = useMenuKeys(ref, onClose)
  return (
    <>
      <div className="fixed inset-0 z-40" onMouseDown={onClose} />
      <div ref={ref} role="menu" aria-label={label} onKeyDown={onKeyDown}
        className={`absolute right-0 top-10 z-50 ${width} rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5 menu-in`}>
        {children}
      </div>
    </>
  )
}

export function MenuItem({ danger, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  return (
    <button role="menuitem" type="button" {...props}
      className={`w-full flex items-center gap-3 text-left px-2.5 py-2 rounded-md text-[13.5px] outline-offset-[-2px] ${danger ? 'text-[var(--danger-text)] hover:bg-[var(--danger)]/10' : 'text-[var(--text)]/85 hover:bg-[var(--hover-2)]'} ${className}`} />
  )
}

export const MenuDivider = () => <div role="separator" className="my-1 border-t border-[var(--line)]" />
