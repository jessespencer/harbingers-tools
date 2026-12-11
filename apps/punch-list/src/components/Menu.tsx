import { useEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { IconButton } from './IconButton'

const ITEMS = '[role="menuitem"]:not(:disabled), [role="menuitemradio"]:not(:disabled)'

/**
 * Keyboard for an open menu: focuses the first item, ↑/↓ (wrapping), Home/End,
 * Esc or Tab closes. Keys it handles don't reach the board's own shortcuts.
 */
export function useMenuKeys(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    // a choice menu opens on the current choice
    const box = ref.current
    ;(box?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ?? box?.querySelector<HTMLElement>(ITEMS))?.focus()
  }, [ref])
  return (e: KeyboardEvent) => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])]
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
export function Menu({ label, icon, text, align = 'right', width = 'w-52', triggerClassName, children }: {
  label: string; icon: ReactNode; width?: string
  /** Extra classes for the icon-only trigger (the phone header makes it 44px). */
  triggerClassName?: string
  /** Show the label and this value beside the icon (with a chevron) instead of an icon-only button. */
  text?: string
  align?: 'left' | 'right'
  /** Menu items; call `close` before an item's action. */
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  return (
    <div className="relative">
      {text ? (
        <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: ${text}`} onClick={() => setOpen((v) => !v)}
          className={`hit h-8 pl-2.5 pr-2 rounded-md flex items-center gap-2 text-[13px] border transition-colors ${open ? 'border-[var(--line-2)] bg-[var(--panel-2)] text-[var(--text)]' : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]'}`}>
          {icon}<span className="whitespace-nowrap">{label}<span className="text-[var(--faint)] mx-1.5" aria-hidden>·</span><span className="text-[var(--text)]">{text}</span></span><ChevronDown size={14} strokeWidth={1.75} aria-hidden />
        </button>
      ) : (
        <IconButton ref={trigger} label={label} active={open} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={triggerClassName}>
          {icon}
        </IconButton>
      )}
      {open && <MenuPanel label={label} width={width} align={align} onClose={close}>{children(close)}</MenuPanel>}
    </div>
  )
}

function MenuPanel({ label, width, align, onClose, children }: { label: string; width: string; align: 'left' | 'right'; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const onKeyDown = useMenuKeys(ref, onClose)
  return (
    <>
      <div className="fixed inset-0 z-40" onMouseDown={onClose} />
      <div ref={ref} role="menu" aria-label={label} onKeyDown={onKeyDown}
        className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} top-10 z-50 ${width} rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5 menu-in`}>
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

/** One choice in a pick-one menu: a check marks the current one. */
export function MenuRadio({ checked, children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { checked: boolean }) {
  return (
    <button role="menuitemradio" aria-checked={checked} type="button" {...props}
      className={`w-full flex items-center gap-3 text-left px-2.5 py-2 rounded-md text-[13.5px] outline-offset-[-2px] hover:bg-[var(--hover-2)] ${checked ? 'text-[var(--text)]' : 'text-[var(--text)]/85'}${className ? ` ${className}` : ''}`}>
      <span className="w-3.5 shrink-0 text-[var(--gold)]">{checked && <Check size={14} strokeWidth={2} aria-hidden />}</span>
      {children}
    </button>
  )
}

/** A labelled set of pick-one items inside a menu. */
export function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="py-1 [&+&]:mt-1 [&+&]:border-t [&+&]:border-[var(--line)] [&+&]:pt-2">
      <div className="label px-2.5 pb-1.5" aria-hidden>{label}</div>
      {children}
    </div>
  )
}

export const MenuDivider = () => <div role="separator" className="my-1 border-t border-[var(--line)]" />
