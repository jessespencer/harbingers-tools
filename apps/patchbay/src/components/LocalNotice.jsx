import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Ellipsis, HardDrive } from 'lucide-react';
import { LOCAL_ONLY, closeWelcome, hadSavedRack, getWelcomeOpen, openWelcome, subscribeWelcome } from '../welcome';
import { exportReminderText, firstSeenAt, lastExportedAt, reminderSnoozedUntil, shouldRemindExport, snoozeReminder } from '../backup';
import { toast } from '../toast';

// Browser-only (public) build: nothing is synced, so tell people up front that
// their rack lives in this browser alone, show them how to use it, and point
// them at Export. Shown once per browser, and again from the toolbar chip.
// Same notice as Punch List's (apps/punch-list/src/components/LocalNotice.tsx).

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** Toolbar chip in the browser-only build, where the sync chip would be. */
export function LocalChip() {
  if (!LOCAL_ONLY) return null;
  return (
    <button
      type="button"
      onClick={openWelcome}
      aria-label="Saved in this browser only. How it works"
      data-tip="Not synced or uploaded: export your config to keep a copy"
      className="hit h-8 px-3 hidden sm:flex items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--bg)] label !text-[10px] hover:!text-[var(--text)] hover:border-[var(--line-2)] transition-colors"
    >
      <HardDrive size={13} strokeWidth={1.75} aria-hidden />
      This browser only
    </button>
  );
}

/**
 * Once per page load, on a return visit with work saved here: ask the browser
 * to keep our storage (Firefox asks the user, which is a lot for a first
 * visit), and if it hasn't been exported in a week, say so quietly.
 * Same as Punch List's checkStorage.
 */
let checkedStorage = false;
function checkStorage(onExport) {
  checkedStorage = true;
  navigator.storage?.persist?.().catch(() => {});
  const now = Date.now();
  const lastExport = lastExportedAt();
  const firstSeen = firstSeenAt(now);
  if (!shouldRemindExport({ lastExport, firstSeen, now, hasData: true, dismissedUntil: reminderSnoozedUntil() })) return;
  toast(exportReminderText(lastExport, now), {
    sticky: true,
    onClose: () => snoozeReminder(),
    action: { label: 'Export config', run: onExport },
  });
}

/** Mount once. onExport / onLoadStudio come from the rack's state; hasWork: anything labelled, patched or saved. */
export function WelcomeHost({ onExport, onLoadStudio, rackIsEmpty, hasWork }) {
  const isOpen = useSyncExternalStore(subscribeWelcome, getWelcomeOpen);
  // not while the welcome is up: it says the same thing
  useEffect(() => {
    if (LOCAL_ONLY && hadSavedRack && hasWork && !isOpen && !checkedStorage) checkStorage(onExport);
  }, [hasWork, isOpen, onExport]);
  if (!isOpen || !LOCAL_ONLY) return null;
  return <Welcome onClose={closeWelcome} onExport={onExport} onLoadStudio={rackIsEmpty ? onLoadStudio : null} />;
}

const MODES = [['normalled', 'N', 'Normalled'], ['half-normalled', 'HN', 'Half-normalled'], ['thru', 'T', 'Thru']];

function Welcome({ onClose, onExport, onLoadStudio }) {
  const box = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    box.current?.querySelector('[data-primary]')?.focus();
    // capture phase, so the rack's own shortcuts (V flips, Esc cancels a patch) don't also fire
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onClose(); return; }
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
  }, [onClose]);

  const secondary = 'hit h-9 px-4 rounded-md text-sm border border-[var(--line-2)] text-[var(--text)] hover:bg-[var(--hover-2)] transition-colors';
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4 overflow-auto animate-[tip-in_140ms_ease-out]" onMouseDown={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="dialog-pop w-full max-w-lg rounded-xl bg-[var(--panel)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-6 sm:p-7 flex flex-col gap-5"
      >
        <div className="flex flex-col gap-1.5">
          <span className="label">Harbingers tools</span>
          <h2 id="welcome-title" className="text-xl font-semibold tracking-tight">Welcome to Patchbay</h2>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            Label, normal and patch a 24-channel patchbay, then see where every signal goes.
            {onLoadStudio ? ' Start blank, or load our studio layout to see a full rack.' : ''}
          </p>
        </div>

        <ol className="flex flex-col gap-3 text-sm leading-relaxed">
          <Step n={1}>Type over a channel’s <i>out</i> and <i>in</i> labels to name its jacks.</Step>
          <Step n={2}>Click two jacks to patch a cable. Hover one to trace it; right-click for stereo.</Step>
          <Step n={3}>
            Click a channel’s badge to change how it’s normalled. Press <kbd>V</kbd> to flip to the rear.
            <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              {MODES.map(([mode, short, name]) => (
                <span key={mode} className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                  <span className={`mode-badge mode-${mode} grid place-items-center`} aria-hidden>{short}</span>
                  {name}
                </span>
              ))}
            </span>
          </Step>
        </ol>

        <div className="rounded-lg border border-[var(--led-amber)]/45 bg-[var(--inset)] p-4 flex gap-3">
          <HardDrive size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--led-amber)]" aria-hidden />
          <div className="text-sm leading-relaxed flex flex-col gap-1">
            <span className="font-medium">Your rack stays in this browser</span>
            <span className="text-[var(--muted)]">
              Nothing is uploaded or synced. Clearing your browser data, a private window or another device
              won’t have it. To keep a copy, open the{' '}
              <Ellipsis size={14} strokeWidth={2} className="inline align-[-2px] text-[var(--text)]" aria-label="···" /> menu
              and pick <b className="font-medium text-[var(--text)]">Export config</b>, and Import it to pick up where you left off.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {onLoadStudio && (
            <button type="button" onClick={() => { onLoadStudio(); onClose(); }} className={`${secondary} mr-auto`}>
              Load studio layout
            </button>
          )}
          <button type="button" onClick={onExport} className={secondary}>Export config</button>
          <button
            type="button"
            data-primary
            onClick={onClose}
            className="hit h-9 px-4 rounded-md text-sm font-medium bg-[var(--text)] text-[var(--bg)] transition-[filter] hover:brightness-110 active:brightness-95 shadow-[var(--shadow-bevel)]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

function Step({ n, children }) {
  return (
    <li className="flex gap-3">
      <span className="mt-px size-5 shrink-0 grid place-items-center rounded-full border border-[var(--line-2)] font-mono text-[11px] text-[var(--muted)]" aria-hidden>{n}</span>
      <div className="min-w-0">{children}</div>
    </li>
  );
}
