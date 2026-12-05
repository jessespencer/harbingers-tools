import { useEffect, useRef, useSyncExternalStore } from 'react';
import { closeDialog, getDialog, subscribeDialog } from '../dialog';

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** Renders the current `ask(...)` dialog. Mount once, near the root. */
export function DialogHost() {
  const d = useSyncExternalStore(subscribeDialog, getDialog);
  return d ? <ConfirmDialog d={d} /> : null;
}

function ConfirmDialog({ d }) {
  const box = useRef(null);
  const cancelRef = useRef(null);
  useEffect(() => {
    // whatever opened it gets focus back when it closes. Read here, not at render:
    // by now a menu that opened the dialog has closed and handed focus back to its button
    const opener = document.activeElement;
    // a destructive dialog starts on Cancel, so a stray Enter doesn't destroy anything
    (d.danger ? cancelRef.current : box.current?.querySelector('[data-confirm]'))?.focus();
    // capture phase, so the app's own shortcuts (Esc cancels a patch, V flips) don't also fire
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeDialog(false); return; }
      if (e.key === 'Tab') {
        const items = [...(box.current?.querySelectorAll(FOCUSABLE) ?? [])];
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [d]);

  return (
    <div className="fixed inset-0 z-[60] bg-[var(--overlay)] grid place-items-center p-4 animate-[tip-in_140ms_ease-out]" onMouseDown={() => closeDialog(false)}>
      <div
        ref={box}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        aria-describedby={d.body ? 'dlg-body' : undefined}
        onMouseDown={(e) => e.stopPropagation()}
        className="dialog-pop w-full max-w-sm rounded-xl bg-[var(--panel)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-4"
      >
        <div className="flex items-start gap-3">
          <span className={`mt-[7px] led ${d.danger ? 'led-red' : 'led-amber'}`} aria-hidden />
          <div className="flex flex-col gap-1.5 min-w-0">
            <h2 id="dlg-title" className="text-[15px] font-semibold leading-snug">{d.title}</h2>
            {d.body && <p id="dlg-body" className="text-sm text-[var(--muted)] leading-relaxed">{d.body}</p>}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => closeDialog(false)}
            className="hit h-9 px-4 rounded-md text-sm border border-[var(--line-2)] text-[var(--text)] hover:bg-[var(--hover-2)] transition-colors"
          >
            {d.cancelLabel}
          </button>
          <button
            type="button"
            data-confirm
            onClick={() => closeDialog(true)}
            className={`hit h-9 px-4 rounded-md text-sm font-medium transition-[filter] hover:brightness-110 active:brightness-95 shadow-[var(--shadow-bevel)] ${d.danger ? 'bg-[var(--danger)] text-white' : 'bg-[var(--text)] text-[var(--bg)]'}`}
          >
            {d.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
