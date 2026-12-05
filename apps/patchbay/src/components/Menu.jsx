import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { IconButton } from './IconButton';

const ITEMS = '[role="menuitem"]:not(:disabled), [role="menuitemradio"]:not(:disabled)';

/** Keyboard for an open menu: focus the current/first item, ↑/↓ wrap, Home/End, Esc or Tab closes. */
function useMenuKeys(ref, onClose) {
  useEffect(() => {
    const box = ref.current;
    (box?.querySelector('[role="menuitemradio"][aria-checked="true"]') ?? box?.querySelector(ITEMS))?.focus();
  }, [ref]);
  return (e) => {
    const items = [...(ref.current?.querySelectorAll(ITEMS) ?? [])];
    const i = items.indexOf(document.activeElement);
    const go = (n) => { e.preventDefault(); e.stopPropagation(); items[(n + items.length) % items.length]?.focus(); };
    switch (e.key) {
      case 'ArrowDown': return go(i + 1);
      case 'ArrowUp': return go(i < 0 ? -1 : i - 1);
      case 'Home': return go(0);
      case 'End': return go(-1);
      case 'Escape':
      case 'Tab': e.preventDefault(); e.stopPropagation(); onClose(); return;
      default:
    }
  };
}

/** An icon button that opens a menu below it. Focus returns to the button on close. */
export function Menu({ label, icon, align = 'right', width = 'w-52', variant = 'chip', children }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const close = () => setOpen(false);
  return (
    <div className="relative">
      <IconButton ref={trigger} variant={variant} label={label} active={open} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {icon}
      </IconButton>
      {open && <MenuPanel label={label} width={width} align={align} onClose={close} returnTo={trigger}>{children(close)}</MenuPanel>}
    </div>
  );
}

function MenuPanel({ label, width, align, onClose, returnTo, children }) {
  const ref = useRef(null);
  const onKeyDown = useMenuKeys(ref, onClose);
  // focus goes back to the button when the menu closes
  useEffect(() => () => returnTo.current?.focus(), [returnTo]);
  return (
    <>
      <div className="fixed inset-0 z-40" onMouseDown={onClose} />
      <div
        ref={ref}
        role="menu"
        aria-label={label}
        onKeyDown={onKeyDown}
        className={`absolute ${align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right'} top-10 z-50 ${width} rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5 menu-in`}
      >
        {children}
      </div>
    </>
  );
}

/**
 * A menu that opens at a point (right-click / long-press). Portalled so the
 * scrolling rack can't clip it; nudged back on screen if it would run off.
 */
export function ContextMenu({ label, heading, x, y, onClose, returnTo, width = 232, children }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const onKeyDown = useMenuKeys(ref, onClose);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const left = Math.max(8, Math.min(x, window.innerWidth - box.offsetWidth - 8));
    const top = y + box.offsetHeight > window.innerHeight - 8 ? Math.max(8, y - box.offsetHeight) : y;
    setPos({ left, top });
  }, [x, y]);
  // the latest onClose, so a re-render doesn't re-run the effect (and steal focus)
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    const el = returnTo;
    const onScroll = () => closeRef.current();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      el?.focus({ preventScroll: true });
    };
  }, [returnTo]);
  return createPortal(
    <>
      <div className="fixed inset-0 z-40" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div
        ref={ref}
        role="menu"
        aria-label={label}
        onKeyDown={onKeyDown}
        style={{ left: pos.left, top: pos.top, width }}
        className="fixed z-50 rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5 menu-in"
      >
        {heading && <div className="label !text-[10px] px-2.5 pt-1.5 pb-1 truncate">{heading}</div>}
        {children}
      </div>
    </>,
    document.body,
  );
}

export function MenuItem({ danger, className = '', ...props }) {
  return (
    <button
      role="menuitem"
      type="button"
      {...props}
      className={`w-full flex items-center gap-3 text-left px-2.5 py-2 rounded-md text-[13.5px] outline-offset-[-2px] ${danger ? 'text-[var(--danger-text)] hover:bg-[var(--danger)]/10' : 'text-[var(--text)] hover:bg-[var(--hover-2)]'} ${className}`}
    />
  );
}

/** One choice in a pick-one menu: a check marks the current one. */
export function MenuRadio({ checked, children, ...props }) {
  return (
    <button
      role="menuitemradio"
      aria-checked={checked}
      type="button"
      {...props}
      className="w-full flex items-center gap-3 text-left px-2.5 py-2 rounded-md text-[13.5px] text-[var(--text)] outline-offset-[-2px] hover:bg-[var(--hover-2)]"
    >
      <span className="w-3.5 shrink-0 text-[var(--gold)]">{checked && <Check size={14} strokeWidth={2} aria-hidden />}</span>
      {children}
    </button>
  );
}

export const MenuDivider = () => <div role="separator" className="my-1 border-t border-[var(--line)]" />;
