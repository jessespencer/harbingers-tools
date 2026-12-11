import { useEffect, useState } from 'react'
import { useSync, takeServerCopy, keepThisDevice, type SyncStatus as Status } from '../sync'
import { useStore, selectData } from '../store'
import { downloadBackup } from '../data'

const LOOK: Record<Exclude<Status, 'local'>, { label: string; dot: string }> = {
  connecting: { label: 'Connecting', dot: 'bg-[var(--faint)]' },
  synced: { label: 'Synced', dot: 'bg-[var(--led-green)] shadow-[0_0_6px_var(--led-green)]' },
  saving: { label: 'Saving', dot: 'bg-[var(--led-amber)] shadow-[0_0_6px_var(--led-amber)] animate-pulse' },
  offline: { label: 'Offline', dot: 'border border-[var(--muted)]' },
  error: { label: 'Sync error', dot: 'bg-[var(--danger)] shadow-[0_0_6px_var(--danger)]' },
  conflict: { label: 'Conflict', dot: 'bg-[var(--danger)] shadow-[0_0_6px_var(--danger)]' },
}

function ago(iso: string | null) {
  if (!iso) return 'never'
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  return new Date(iso).toLocaleString()
}

/** Small chip in the toolbar: is this device's data on the server? */
export function SyncStatus() {
  const { status, lastSyncedAt, dirty, errorMessage } = useSync()
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t) }, [])
  // browser-only build: nothing to sync, so no chip
  if (status === 'local') return null
  const look = LOOK[status]
  const title =
    status === 'offline'
      ? `Can't reach the sync server. Everything is saved on this device${dirty ? ' and will sync when it’s back' : ''}. Last synced: ${ago(lastSyncedAt)}.`
      : status === 'error'
        ? `${errorMessage ?? 'The sync server rejected this save.'} Everything is still saved on this device. It will try again on your next change or when you return to this tab. Last synced: ${ago(lastSyncedAt)}.`
        : status === 'conflict'
          ? 'This device and the server both changed. Choose which copy to keep.'
          : `Last synced: ${ago(lastSyncedAt)}`
  return (
    <span
      tabIndex={0}
      role="status"
      aria-label={`Sync: ${look.label}. ${title}`}
      data-tip={title}
      className="h-8 px-2.5 sm:px-3 flex items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--bg)] label !text-[10px] cursor-default hover:border-[var(--line-2)]"
    >
      <span className={`size-2 rounded-full ${look.dot}`} />
      <span className="hidden sm:inline">{look.label}{status === 'offline' && dirty ? ' ·  unsynced' : ''}</span>
    </span>
  )
}

/** Shown when both this device and the server changed since the last sync. */
export function ConflictBanner() {
  const conflict = useSync((s) => s.conflict)
  if (!conflict) return null
  const when = conflict.serverUpdatedAt ? new Date(conflict.serverUpdatedAt).toLocaleString() : 'recently'
  const btn = 'h-8 px-3 rounded-md text-sm border'
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[min(640px,calc(100vw-2rem))] rounded-xl bg-[var(--panel-2)] border border-[var(--danger)]/50 shadow-[var(--shadow-pop)] p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 size-2 rounded-full shrink-0 bg-[var(--danger)] shadow-[0_0_6px_var(--danger)]" />
        <div className="text-sm leading-relaxed">
          <div className="font-medium">This device and the server have different versions.</div>
          <div className="text-[var(--muted)]">
            The server copy was saved {when}. Pick the one to keep; the other is replaced.
            The server also keeps its past versions, and you can download this device’s copy first.
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button className={`${btn} border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] mr-auto`}
          onClick={() => downloadBackup(selectData(useStore.getState()))}>Download this device’s copy</button>
        <button className={`${btn} border-[var(--line-2)] hover:border-[var(--focus)]`} onClick={takeServerCopy}>Use server version</button>
        <button className={`${btn} border-transparent bg-[var(--text)] text-[var(--bg)] font-medium`} onClick={keepThisDevice}>Keep this device’s</button>
      </div>
    </div>
  )
}
