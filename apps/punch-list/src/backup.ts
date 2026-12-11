import { downloadBackup } from './data'
import { selectData, useStore } from './store'
import { readItem, writeItem } from './storage'

/**
 * Export, and remember when it happened, so the browser-only build can nudge
 * people who haven't kept a copy lately (Safari clears a site's storage after
 * 7 days without a visit).
 */

export const DAY = 24 * 60 * 60 * 1000
const EXPORTED_KEY = 'punch-list-exported-at'
const SNOOZE_KEY = 'punch-list-export-reminder-until'

const readTime = (key: string) => {
  const n = Number(readItem(key))
  return Number.isFinite(n) && n > 0 ? n : null
}

export const lastExportedAt = () => readTime(EXPORTED_KEY)
export const reminderSnoozedUntil = () => readTime(SNOOZE_KEY)
export const markExported = (now = Date.now()) => { writeItem(EXPORTED_KEY, String(now)) }
export const snoozeReminder = (now = Date.now()) => { writeItem(SNOOZE_KEY, String(now + 7 * DAY)) }

/** Download a backup of everything and note the time. */
export function exportBackup() {
  downloadBackup(selectData(useStore.getState()))
  markExported()
}

/** Remind when there's data and it was never exported, or not for over a week, unless snoozed. */
export function shouldRemindExport(o: { lastExport: number | null; now: number; hasData: boolean; dismissedUntil: number | null }) {
  if (!o.hasData) return false
  if (o.dismissedUntil !== null && o.now < o.dismissedUntil) return false
  return o.lastExport === null || o.now - o.lastExport > 7 * DAY
}

export function exportReminderText(lastExport: number | null, now: number) {
  if (lastExport === null) return 'No backup exported yet. Export one to keep a copy.'
  const days = Math.floor((now - lastExport) / DAY)
  return `Last exported ${days} days ago. Export a backup to keep a copy.`
}
