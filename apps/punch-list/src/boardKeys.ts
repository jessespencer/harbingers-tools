/** Anything that looks enough like an Element for `closest` checks (plain objects in tests). */
interface ElementLike { closest(selector: string): ElementLike | null }

const FIELDS = 'input, textarea, select, [contenteditable]'
const OVERLAYS = ['[role="dialog"]', '[role="alertdialog"]', '[aria-modal="true"]', '[role="menu"]']
/** An overlay the board drives itself (its cell menu, its shortcuts panel) opts back in with this. */
const OWN = '[data-board-keys]'
const OVERLAY = OVERLAYS.join(', ')
const OPEN_OVERLAY = OVERLAYS.map((s) => `${s}:not(${OWN})`).join(', ')
/** Enter and Space belong to these: the browser activates them. */
const CONTROLS = 'button, a[href], input, select, textarea, summary, [role="button"], [role="link"], [role="menuitem"], [role="menuitemradio"], [role="radio"], [role="checkbox"], [role="switch"], [role="tab"]'

const asElement = (t: unknown): ElementLike | null =>
  t && typeof (t as ElementLike).closest === 'function' ? (t as ElementLike) : null

/**
 * Whether the board's window-level shortcuts should leave this keydown alone:
 * typing in a field, anything inside (or while there is open) a dialog or menu
 * that isn't the board's own, and Enter/Space on a button, link or form control.
 */
export function shouldIgnoreBoardKey(
  e: { key: string; target: unknown },
  doc: { querySelector(selector: string): unknown },
): boolean {
  const el = asElement(e.target)
  if (el) {
    if (el.closest(FIELDS)) return true
    const box = el.closest(OVERLAY)
    if (box && !box.closest(OWN)) return true
    if ((e.key === 'Enter' || e.key === ' ') && el.closest(CONTROLS)) return true
  }
  return !!doc.querySelector(OPEN_OVERLAY)
}
