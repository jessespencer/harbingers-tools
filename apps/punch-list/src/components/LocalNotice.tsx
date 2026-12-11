import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { Ellipsis, HardDrive } from 'lucide-react'
import { SYNC_ON } from '../sync'
import { useStore, hadSavedData } from '../store'
import { exportBackup, exportReminderText, firstSeenAt, lastExportedAt, reminderSnoozedUntil, shouldRemindExport, snoozeReminder } from '../backup'
import { useFocusTrap } from '../useFocusTrap'
import { Led } from './CellView'
import { ask } from './Dialog'
import { toast } from './Toasts'
import type { CellState } from '../types'

// Browser-only (public) build: nothing is synced, so tell people up front that
// their work lives in this browser alone, show them how to use the board, and
// point them at Export. Shown once per browser, and again from the toolbar chip.

const SEEN_KEY = 'punch-list-welcomed'
const SELF_HOST_URL = 'https://github.com/jessespencer/harbingers-tools#run-it-on-your-own-server'

function seen() {
  try { return localStorage.getItem(SEEN_KEY) !== null } catch { return true }
}
function markSeen() {
  try { localStorage.setItem(SEEN_KEY, '1') } catch { /* private mode: it just shows again next time */ }
}

// first visit: open straight away (someone who already has data has used it before)
const useWelcome = create<{ open: boolean }>(() => ({ open: !SYNC_ON && !hadSavedData && !seen() }))
export const openWelcome = () => useWelcome.setState({ open: true })

/** Toolbar chip in the browser-only build, where the sync chip would be. */
export function LocalChip() {
  if (SYNC_ON) return null
  return (
    <button onClick={openWelcome} aria-label="Saved in this browser only. How it works"
      data-tip="Not synced or uploaded: export a backup to keep a copy"
      className="hit h-8 px-2.5 sm:px-3 flex items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--bg)] label !text-[10px] hover:text-[var(--text)] hover:border-[var(--line-2)]">
      <HardDrive size={13} strokeWidth={1.75} aria-hidden />
      <span className="hidden sm:inline">This browser only</span>
    </button>
  )
}

/**
 * Once per page load in the browser-only build: ask the browser to keep our
 * storage (Safari otherwise clears it after a week without a visit), and if
 * there's work here that hasn't been exported in a week, say so quietly.
 */
let checkedStorage = false
function checkStorage() {
  if (checkedStorage || SYNC_ON) return
  checkedStorage = true
  // only once there's saved work: Firefox asks the user, which is a lot for a first visit
  if (hadSavedData) navigator.storage?.persist?.().catch(() => {})
  const now = Date.now()
  const lastExport = lastExportedAt()
  const hasData = hadSavedData && useStore.getState().projects.length > 0
  if (!hasData) return
  const firstSeen = firstSeenAt(now)
  if (!shouldRemindExport({ lastExport, firstSeen, now, hasData, dismissedUntil: reminderSnoozedUntil() })) return
  toast(exportReminderText(lastExport, now), {
    key: 'export-reminder', sticky: true, onClose: () => snoozeReminder(),
    action: { label: 'Export backup', run: exportBackup },
  })
}

export function WelcomeHost() {
  const open = useWelcome((s) => s.open)
  // not while the welcome is up: it says the same thing
  useEffect(() => { if (!open) checkStorage() }, [open])
  if (!open || SYNC_ON) return null
  return <Welcome onClose={() => { markSeen(); useWelcome.setState({ open: false }) }} />
}

const LEGEND: [CellState, string][] = [['next', 'Next up'], ['progress', 'In progress'], ['done', 'Done'], ['na', 'N/A']]

function Welcome({ onClose }: { onClose: () => void }) {
  const trap = useFocusTrap<HTMLDivElement>()
  const hasProjects = useStore((s) => s.projects.length > 0)
  const [busy, setBusy] = useState(false)

  const startFresh = async () => {
    setBusy(true)
    const ok = await ask({
      title: 'Remove the example projects?',
      body: 'You’ll start with an empty Punch List. You can bring the examples back from the ··· menu.',
      confirmLabel: 'Remove examples', danger: true,
    })
    setBusy(false)
    if (!ok) return
    const s = useStore.getState()
    s.replaceData({ projects: [], inProgressWeight: s.settings.inProgressWeight })
    onClose()
  }

  const btn = 'h-9 px-3.5 rounded-md text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]'
  return (
    // the confirm dialog sits on top while it's asking, so this one ignores keys then
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4 overflow-auto" onMouseDown={() => !busy && onClose()}>
      <div ref={trap} role="dialog" aria-modal="true" aria-labelledby="welcome-title"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Escape' && !busy) { e.stopPropagation(); onClose() } }}
        className="toast-pop w-full max-w-lg rounded-xl bg-[var(--panel)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-6 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className="label">Harbingers tools</span>
          <h2 id="welcome-title" className="text-xl font-semibold tracking-tight">Welcome to Punch List</h2>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            Track a record song by song, part by part, until it’s mixed and mastered. The projects here are real
            Harbingers releases to poke around in. Make your own with <b className="font-medium text-[var(--text)]">New project</b>.
          </p>
        </div>

        <ol className="flex flex-col gap-3 text-sm leading-relaxed">
          <Step n={1}>Open a project: songs run down the side, parts and stages across the top.</Step>
          <Step n={2}>
            Click a cell to move it along. Alt-click marks it N/A; right-click (or press and hold) adds a note.
            <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              {LEGEND.map(([state, name]) => (
                <span key={state} className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                  <span className="size-5 grid place-items-center rounded-[4px] border border-[var(--line)] bg-[var(--inset)]" aria-hidden>
                    <Led state={state} animate={false} />
                  </span>
                  {name}
                </span>
              ))}
            </span>
          </Step>
          <Step n={3}>Press <kbd>?</kbd> on a board for every shortcut.</Step>
        </ol>

        <div className="rounded-lg border border-[var(--led-amber)]/45 bg-[var(--inset)] p-4 flex gap-3">
          <HardDrive size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--led-amber)]" aria-hidden />
          <div className="text-sm leading-relaxed flex flex-col gap-1">
            <span className="font-medium">Your changes stay in this browser</span>
            <span className="text-[var(--muted)]">
              Nothing is uploaded or synced. Clearing your browser data, a private window or another device
              won’t have them. To keep a copy, open the <Ellipsis size={14} strokeWidth={2} className="inline align-[-2px] text-[var(--text)]" aria-label="···" /> menu
              and pick <b className="font-medium text-[var(--text)]">Export backup</b>,
              and Import it to pick up where you left off.
            </span>
            <span className="text-[var(--muted)]">
              Want it synced across your devices? Run your own copy on a computer or home server:{' '}
              <a href={SELF_HOST_URL} target="_blank" rel="noreferrer"
                className="font-medium text-[var(--text)] underline underline-offset-2 decoration-[var(--line-2)] hover:decoration-[var(--text)] rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
                setup guide on GitHub
              </a>.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {hasProjects && (
            <button onClick={startFresh}
              className={`${btn} mr-auto border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]`}>
              Start empty
            </button>
          )}
          {hasProjects && (
            <button onClick={exportBackup}
              className={`${btn} border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]`}>
              Export backup
            </button>
          )}
          <button onClick={onClose} className={`${btn} font-medium bg-[var(--text)] text-[var(--bg)] hover:opacity-90`}>
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-px size-5 shrink-0 grid place-items-center rounded-full border border-[var(--line-2)] font-mono text-[11px] text-[var(--muted)]" aria-hidden>{n}</span>
      <div className="min-w-0">{children}</div>
    </li>
  )
}
