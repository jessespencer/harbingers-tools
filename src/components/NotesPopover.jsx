import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NotebookPen, StickyNote } from 'lucide-react';
import { IconButton } from './IconButton';

const WIDTH = 220;

/** Per-channel notes. The popover is portalled so the scrolling rack can't clip it. */
export function NotesPopover({ unitId, column, notes, onChange }) {
  const [pos, setPos] = useState(null);
  const trigger = useRef(null);
  const box = useRef(null);
  const open = !!pos;

  const close = (refocus = true) => {
    setPos(null);
    if (refocus) trigger.current?.focus();
  };

  const toggle = () => {
    if (open) return close();
    const r = trigger.current.getBoundingClientRect();
    const left = Math.min(Math.max(r.left + r.width / 2 - WIDTH / 2, 8), window.innerWidth - WIDTH - 8);
    setPos({ left, top: r.bottom + 6 });
  };

  // flip above if it would run off the bottom
  useLayoutEffect(() => {
    if (!pos || !box.current || pos.flipped) return;
    const h = box.current.offsetHeight;
    if (pos.top + h > window.innerHeight - 8) {
      const r = trigger.current.getBoundingClientRect();
      setPos({ ...pos, top: Math.max(8, r.top - h - 6), flipped: true });
    }
  }, [pos]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!box.current?.contains(e.target) && !trigger.current?.contains(e.target)) close(false);
    };
    const onScroll = (e) => { if (!box.current?.contains(e.target)) close(false); };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  const Icon = notes ? StickyNote : NotebookPen;
  return (
    <>
      <IconButton
        ref={trigger}
        variant="ghost"
        className={`notes-btn ${notes ? '!text-[var(--gold)]' : ''}`}
        label={notes ? `Channel ${column} notes` : `Add notes to channel ${column}`}
        tip={notes ? notes : 'Add notes'}
        active={open}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggle}
      >
        <Icon size={13} strokeWidth={1.75} aria-hidden />
      </IconButton>
      {open && createPortal(
        <div
          ref={box}
          role="dialog"
          aria-label={`Channel ${column} notes`}
          style={{ left: pos.left, top: pos.top, width: WIDTH }}
          className="fixed z-50 rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-2.5 flex flex-col gap-2 menu-in"
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}
          onBlur={(e) => { if (!box.current?.contains(e.relatedTarget) && e.relatedTarget !== trigger.current) close(false); }}
        >
          <label htmlFor={`notes-${unitId}-${column}`} className="label flex items-center justify-between">
            Ch {column} notes <span className="normal-case tracking-normal"><kbd>Esc</kbd></span>
          </label>
          <textarea
            id={`notes-${unitId}-${column}`}
            value={notes}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Gear, cable, quirks…"
            autoFocus
            rows={3}
            className="w-full resize-y min-h-[64px] rounded-md bg-[var(--bg)] border border-[var(--border-field)] px-2.5 py-2 text-[13px] text-[var(--text)] placeholder:text-[var(--muted)] outline-none hover:border-[var(--muted)] focus:border-[var(--focus-ring)]"
          />
        </div>,
        document.body,
      )}
    </>
  );
}
