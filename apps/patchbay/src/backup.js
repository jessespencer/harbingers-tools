// Backups: the rack plus its preset slots in one dated file, and (browser-only
// build) a reminder for people who haven't kept a copy lately, since Safari
// clears a site's storage after 7 days without a visit. Same rules as Punch
// List's (apps/punch-list/src/backup.ts).

import { migrate } from './rack';

export const DAY = 24 * 60 * 60 * 1000;
const EXPORTED_KEY = 'patchbay-exported-at';
const SNOOZE_KEY = 'patchbay-export-reminder-until';
const FIRST_SEEN_KEY = 'patchbay-first-seen';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };
const readTime = (key) => {
  const n = Number(read(key));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const lastExportedAt = () => readTime(EXPORTED_KEY);
export const reminderSnoozedUntil = () => readTime(SNOOZE_KEY);
/** When this browser first had work saved, recorded on the first check that finds some. */
export function firstSeenAt(now = Date.now()) {
  const seen = readTime(FIRST_SEEN_KEY);
  if (seen !== null) return seen;
  write(FIRST_SEEN_KEY, String(now));
  return now;
}
export const markExported = (now = Date.now()) => write(EXPORTED_KEY, String(now));
export const snoozeReminder = (now = Date.now()) => write(SNOOZE_KEY, String(now + 7 * DAY));

/** Download the rack and presets as a dated JSON file, and note the time. */
export function downloadBackup(state, presets) {
  const file = { app: 'patchbay', schema: 1, exportedAt: new Date().toISOString(), state, presets };
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `patchbay-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  markExported();
}

/**
 * Read a backup: this format, or an older export that held only the rack.
 * Returns { ok, state, presets } (presets null when the file has none) or { ok: false, reason }.
 */
export function parseBackup(json) {
  if (json?.app === 'patchbay') {
    if (typeof json.schema === 'number' && json.schema > 1) {
      return { ok: false, reason: 'It’s from a newer version of Patchbay.' };
    }
    const state = migrate(json.state);
    if (!state) return { ok: false, reason: 'Its rack is damaged.' };
    const presets = Array.isArray(json.presets)
      ? json.presets.map((p, i) => ({
        name: typeof p?.name === 'string' ? p.name : `Session ${String.fromCharCode(65 + i)}`,
        data: p?.data ? migrate(p.data) : null,
      }))
      : null;
    return { ok: true, state, presets };
  }
  const state = migrate(json);
  return state ? { ok: true, state, presets: null } : { ok: false, reason: 'That file isn’t a Patchbay config.' };
}

/**
 * Remind when there's work that hasn't been exported for over a week (or, never
 * exported, a week after the work started here), unless snoozed.
 */
export function shouldRemindExport({ lastExport, firstSeen, now, hasData, dismissedUntil }) {
  if (!hasData) return false;
  if (dismissedUntil !== null && now < dismissedUntil) return false;
  return now - (lastExport ?? firstSeen) > 7 * DAY;
}

export function exportReminderText(lastExport, now) {
  if (lastExport === null) return 'No backup exported yet. Export your config to keep a copy.';
  const days = Math.floor((now - lastExport) / DAY);
  return `Last exported ${days} days ago. Export your config to keep a copy.`;
}
