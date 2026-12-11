import { describe, expect, it } from 'vitest'
import { DAY, exportReminderText, shouldRemindExport } from './backup'

const now = 100 * DAY
const remind = (o: Partial<Parameters<typeof shouldRemindExport>[0]>) =>
  shouldRemindExport({ lastExport: null, firstSeen: now - 30 * DAY, now, hasData: true, dismissedUntil: null, ...o })

describe('export reminder', () => {
  it('shows when there is data that was never exported, a week after it started', () => {
    expect(remind({})).toBe(true)
  })
  it('stays quiet in the first week of never-exported work', () => {
    expect(remind({ firstSeen: now })).toBe(false)
    expect(remind({ firstSeen: now - 6 * DAY })).toBe(false)
    expect(remind({ firstSeen: now - 8 * DAY })).toBe(true)
  })
  it('stays quiet with no data', () => {
    expect(remind({ hasData: false })).toBe(false)
  })
  it('stays quiet within a week of the last export, and shows after', () => {
    expect(remind({ lastExport: now - 6 * DAY })).toBe(false)
    expect(remind({ lastExport: now - 7 * DAY })).toBe(false)
    expect(remind({ lastExport: now - 8 * DAY })).toBe(true)
  })
  it('stays quiet while dismissed, and comes back when that runs out', () => {
    expect(remind({ dismissedUntil: now + DAY })).toBe(false)
    expect(remind({ dismissedUntil: now - 1 })).toBe(true)
  })
  it('says how long ago the last export was', () => {
    expect(exportReminderText(now - 12 * DAY - 5, now)).toMatch(/^Last exported 12 days ago/)
    expect(exportReminderText(null, now)).toMatch(/^No backup exported yet/)
  })
})
