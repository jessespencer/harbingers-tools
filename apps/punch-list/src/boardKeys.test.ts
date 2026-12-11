import { describe, expect, it } from 'vitest'
import { shouldIgnoreBoardKey } from './boardKeys'

/**
 * A fake element: `matches` lists the selector parts it (or an ancestor) matches,
 * `parent` is the next ancestor. `closest` walks up checking each comma-separated part.
 */
interface Fake { matches: string[]; parent?: Fake; closest(sel: string): Fake | null }
function el(matches: string[], parent?: Fake): Fake {
  const self: Fake = {
    matches, parent,
    closest(sel) {
      const parts = sel.split(',').map((s) => s.trim())
      for (let n: Fake | undefined = self; n; n = n.parent) if (parts.some((p) => n!.matches.includes(p))) return n
      return null
    },
  }
  return self
}
/** A document whose querySelector finds something when any selector part is listed in `open`. */
const doc = (open: string[] = []) => ({
  querySelector: (sel: string) => (sel.split(',').map((s) => s.trim()).some((p) => open.includes(p)) ? {} : null),
})

const body = el(['body'])
const boardCell = el(['div'], body)

describe('shouldIgnoreBoardKey', () => {
  it('lets board keys through when focus is on the page and nothing is open', () => {
    expect(shouldIgnoreBoardKey({ key: '1', target: boardCell }, doc())).toBe(false)
    expect(shouldIgnoreBoardKey({ key: 'Enter', target: body }, doc())).toBe(false)
  })

  it('ignores keys typed in a field', () => {
    expect(shouldIgnoreBoardKey({ key: '1', target: el(['input'], body) }, doc())).toBe(true)
    expect(shouldIgnoreBoardKey({ key: 'w', target: el(['[contenteditable]'], body) }, doc())).toBe(true)
  })

  it('ignores keys inside a modal dialog such as the Welcome dialog', () => {
    const welcome = el(['[role="dialog"]', '[aria-modal="true"]'], body)
    const gotIt = el(['button'], welcome)
    expect(shouldIgnoreBoardKey({ key: '1', target: gotIt }, doc())).toBe(true)
    expect(shouldIgnoreBoardKey({ key: 'ArrowDown', target: gotIt }, doc())).toBe(true)
  })

  it('ignores keys inside an open menu such as the More menu', () => {
    const menu = el(['[role="menu"]'], body)
    expect(shouldIgnoreBoardKey({ key: '2', target: el(['button', '[role="menuitem"]'], menu) }, doc())).toBe(true)
  })

  it('ignores keys while a modal or menu is open even if focus is outside it', () => {
    expect(shouldIgnoreBoardKey({ key: '3', target: body }, doc(['[aria-modal="true"]:not([data-board-keys])']))).toBe(true)
    expect(shouldIgnoreBoardKey({ key: 'l', target: body }, doc(['[role="menu"]:not([data-board-keys])']))).toBe(true)
  })

  it("still handles keys in the board's own cell menu and shortcuts panel", () => {
    const cellMenu = el(['[role="menu"]', '[data-board-keys]'], body)
    expect(shouldIgnoreBoardKey({ key: '0', target: el(['button', '[role="menuitem"]'], cellMenu) }, doc())).toBe(false)
    const help = el(['[role="dialog"]', '[data-board-keys]'], body)
    expect(shouldIgnoreBoardKey({ key: '?', target: el(['button'], help) }, doc())).toBe(false)
  })

  it('never takes Enter or Space from a button, link or form control', () => {
    expect(shouldIgnoreBoardKey({ key: 'Enter', target: el(['button'], body) }, doc())).toBe(true)
    expect(shouldIgnoreBoardKey({ key: ' ', target: el(['a[href]'], body) }, doc())).toBe(true)
    // other keys on a toolbar button still reach the board
    expect(shouldIgnoreBoardKey({ key: '1', target: el(['button'], body) }, doc())).toBe(false)
  })

  it('handles a target that is not an element (window, document)', () => {
    expect(shouldIgnoreBoardKey({ key: '1', target: {} }, doc())).toBe(false)
    expect(shouldIgnoreBoardKey({ key: '1', target: null }, doc(['[role="alertdialog"]:not([data-board-keys])']))).toBe(true)
  })
})
