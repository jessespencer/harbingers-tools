import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type Tip = { text: string; key?: string; x: number; y: number; below: boolean }

const DELAY = 350

/**
 * One tooltip for the whole app. Give any element `data-tip="Label"` (and
 * optionally `data-tip-key="W"` for its shortcut) and it shows a styled
 * tooltip on hover or keyboard focus. Truncated text gets `data-tip-overflow`:
 * it shows its own full text, and only when it's actually cut off.
 * Mount once, near the root.
 */
export function TooltipLayer() {
  const [tip, setTip] = useState<Tip | null>(null)

  useEffect(() => {
    let timer: number | undefined
    let current: HTMLElement | null = null
    let visible = false
    // a control you just clicked stays quiet until the pointer leaves it
    let suppressed: HTMLElement | null = null

    const show = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      const below = r.top < 44
      visible = true
      setTip({ text: el.dataset.tip ?? el.textContent ?? '', key: el.dataset.tipKey, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below })
    }
    const hide = () => { window.clearTimeout(timer); current = null; visible = false; setTip(null) }
    // nearest element with something to say: cut-off text first, then a plain tip
    const find = (target: EventTarget | null): HTMLElement | null => {
      let el = (target as Element | null)?.closest?.<HTMLElement>('[data-tip], [data-tip-overflow]') ?? null
      while (el && el.hasAttribute('data-tip-overflow') && !el.hasAttribute('data-tip')) {
        if (el.scrollWidth > el.clientWidth + 1) return el
        el = el.parentElement?.closest<HTMLElement>('[data-tip], [data-tip-overflow]') ?? null
      }
      return el
    }
    const enter = (target: EventTarget | null, delay: number) => {
      const el = find(target)
      if (el !== suppressed) suppressed = null
      if (el === current || (el && el === suppressed)) return
      window.clearTimeout(timer)
      current = el
      if (!el) { visible = false; setTip(null); return }
      // once a tooltip is up, moving to a neighbour swaps it instantly
      if (visible) show(el)
      else timer = window.setTimeout(() => { if (current === el) show(el) }, delay)
    }

    const press = (e: PointerEvent) => { suppressed = find(e.target); hide() }
    const over = (e: PointerEvent) => { if (e.pointerType === 'mouse') enter(e.target, DELAY) }
    const focus = (e: FocusEvent) => { if ((e.target as HTMLElement).matches?.(':focus-visible')) enter(e.target, 0) }
    document.addEventListener('pointerover', over)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('keydown', hide, true)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('keydown', hide, true)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [])

  if (!tip) return null
  // keep it on screen near the edges
  const left = Math.min(Math.max(tip.x, 90), window.innerWidth - 90)
  return createPortal(
    <div role="tooltip"
      style={{ left, top: tip.y, transform: `translate(-50%, ${tip.below ? '0' : '-100%'})` }}
      className="fixed z-[100] pointer-events-none max-w-[300px] w-max flex items-center gap-2 rounded-md bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] px-2 py-1 text-[12px] text-[var(--text)] animate-[tip-in_120ms_ease-out]">
      {tip.text}
      {tip.key && <kbd>{tip.key}</kbd>}
    </div>,
    document.body,
  )
}
