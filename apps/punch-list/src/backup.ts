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
const FIRST_SEEN_KEY = 'punch-list-first-seen'

const readTime = (key: string) => {
  const n = Number(readItem(key))
  return Number.isFinite(n) && n > 0 ? n : null
}

export const lastExportedAt = () => readTime(EXPORTED_KEY)
export const reminderSnoozedUntil = () => readTime(SNOOZE_KEY)
/** When this browser first had saved work, recorded on the first check that finds some. */
export function firstSeenAt(now = Date.now()) {
  const seen = readTime(FIRST_SEEN_KEY)
  if (seen !== null) return seen
  writeItem(FIRST_SEEN_KEY, String(now))
  return now
}
export const markExported = (now = Date.now()) => { writeItem(EXPORTED_KEY, String(now)) }
export const snoozeReminder = (now = Date.now()) => { writeItem(SNOOZE_KEY, String(now + 7 * DAY)) }

/** Download a backup of everything and note the time. */
export function exportBackup() {
  downloadBackup(selectData(useStore.getState()))
  markExported()
}

/**
 * Remind when there's data that hasn't been exported for over a week (or, never
 * exported, a week after the work started here), unless snoozed.
 */
export function shouldRemindExport(o: { lastExport: number | null; firstSeen: number; now: number; hasData: boolean; dismissedUntil: number | null }) {
  if (!o.hasData) return false
  if (o.dismissedUntil !== null && o.now < o.dismissedUntil) return false
  return o.now - (o.lastExport ?? o.firstSeen) > 7 * DAY
}

export function exportReminderText(lastExport: number | null, now: number) {
  if (lastExport === null) return 'No backup exported yet. Export one to keep a copy.'
  const days = Math.floor((now - lastExport) / DAY)
  return `Last exported ${days} days ago. Export a backup to keep a copy.`
}
