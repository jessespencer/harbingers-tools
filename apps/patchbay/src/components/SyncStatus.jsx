import { useEffect, useState } from 'react';

const LOOK = {
  connecting: { label: 'Connecting', dot: 'bg-[var(--faint)]' },
  synced: { label: 'Synced', dot: 'bg-[var(--led-green)] shadow-[0_0_6px_var(--led-green)]' },
  saving: { label: 'Saving', dot: 'bg-[var(--led-amber)] shadow-[0_0_6px_var(--led-amber)] animate-pulse' },
  offline: { label: 'Offline', dot: 'border border-[var(--muted)]' },
};

function ago(iso) {
  if (!iso) return 'not yet';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(iso).toLocaleString();
}

/** Same chip as Punch List's: is this rack on the server? Hidden when there's no server. */
export function SyncStatus({ status, lastSyncedAt }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  const look = LOOK[status];
  if (!look) return null;
  const tip = status === 'offline'
    ? 'Can’t reach the server. Changes are saved in this browser and sync when it’s back.'
    : `Shared with every browser on this server. Last synced: ${ago(lastSyncedAt)}`;
  return (
    <span tabIndex={0} data-tip={tip} className="h-8 px-3 hidden sm:flex items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--bg)] label !text-[10px]">
      <span className={`size-2 rounded-full ${look.dot}`} aria-hidden />
      {look.label}
    </span>
  );
}
