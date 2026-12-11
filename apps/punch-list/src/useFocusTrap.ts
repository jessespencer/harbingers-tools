import { useEffect, useRef, useState } from 'react'

/** Open traps, innermost last: only the innermost one (a note editor over the phone's song sheet) keeps Tab. */
const open: HTMLElement[] = []

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/**
 * Keep Tab inside a dialog while it's open, and give focus back to whatever
 * opened it when it closes. Returns a ref for the dialog's container.
 */
export function useFocusTrap<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  // read at first render: by the time effects run, an autoFocus field inside already has focus
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    const box = ref.current
    // focus something inside unless a field already took it (autoFocus)
    if (box && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    if (box) open.push(box)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !box || open[open.length - 1] !== box) return
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      else if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      if (box) open.splice(open.indexOf(box), 1)
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return ref
}
