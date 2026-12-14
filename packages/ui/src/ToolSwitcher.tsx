import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUpRight, Check, ChevronsUpDown } from 'lucide-react'
import logo from './harbingers-logo.svg'
import { TOOLS, homeHref, toolHref } from './tools'
import './tool-switcher.css'

const ITEMS = '[role="menuitem"]'
const WEBSITE = 'https://weareharbingers.com'

/**
 * The Harbingers wordmark as a menu of every web tool. Sits where each tool's
 * app bar shows the wordmark. Styled from the tools' shared theme tokens
 * (--text, --muted, --panel-2, --line-2, --gold, --focus-ring…), so it follows
 * light and dark with the app. `current` is a tool's id, or 'home' on the
 * home page (which checks All tools).
 */
export function ToolSwitcher({ current, className = '' }: { current: string; className?: string }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) trigger.current?.focus()
  }

  // open on the current tool; a click anywhere else closes it
  useEffect(() => {
    if (!open) return
    const box = panel.current
    ;(box?.querySelector<HTMLElement>('[aria-current="page"]') ?? box?.querySelector<HTMLElement>(ITEMS))?.focus()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!box?.contains(t) && !trigger.current?.contains(t)) close(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const onKeyDown = (e: KeyboardEvent) => {
    const items = [...(panel.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => { e.preventDefault(); e.stopPropagation(); items[(n + items.length) % items.length]?.focus() }
    switch (e.key) {
      case 'ArrowDown': return go(i + 1)
      case 'ArrowUp': return go(i < 0 ? -1 : i - 1)
      case 'Home': return go(0)
      case 'End': return go(-1)
      case 'Escape': case 'Tab': e.preventDefault(); e.stopPropagation(); close(); return
    }
  }

  const here = TOOLS.find((t) => t.id === current)
  return (
    <div className={`hb-switcher ${className}`}>
      <button
        ref={trigger}
        type="button"
        className="hb-switcher-trigger hit"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Harbingers tools${here ? `, now in ${here.name}` : current === 'home' ? ', now on All tools' : ''}`}
        data-tip="Switch tool"
        onClick={() => setOpen((v) => !v)}
      >
        <span
          className="hb-switcher-mark"
          aria-hidden
          style={{ mask: `url(${logo}) center / contain no-repeat`, WebkitMask: `url(${logo}) center / contain no-repeat` }}
        />
        <ChevronsUpDown className="hb-switcher-chevron" size={14} strokeWidth={1.75} aria-hidden />
      </button>
      {open && (
        <div ref={panel} role="menu" aria-label="Harbingers tools" className="hb-switcher-panel" onKeyDown={onKeyDown}>
          <a role="menuitem" href={WEBSITE} target="_blank" rel="noopener noreferrer" className="hb-switcher-item">
            <span className="hb-switcher-name">weareharbingers.com</span>
            <ArrowUpRight className="hb-switcher-trail" size={14} strokeWidth={1.75} aria-hidden />
          </a>
          <div role="separator" className="hb-switcher-sep" />
          <div className="hb-switcher-heading">Harbingers tools</div>
          <a
            role="menuitem"
            href={homeHref()}
            aria-current={current === 'home' ? 'page' : undefined}
            className="hb-switcher-item"
            onClick={(e) => { if (current === 'home') { e.preventDefault(); close() } }}
          >
            <span className="hb-switcher-name">All tools</span>
            {current === 'home' && <Check className="hb-switcher-check" size={14} strokeWidth={2} aria-hidden />}
          </a>
          {TOOLS.map((t) => {
            const isHere = t.id === current
            return (
              <a
                key={t.id}
                role="menuitem"
                href={toolHref(t)}
                aria-current={isHere ? 'page' : undefined}
                className="hb-switcher-item"
                onClick={(e) => { if (isHere) { e.preventDefault(); close() } }}
              >
                <span className="hb-switcher-text">
                  <span className="hb-switcher-name">{t.name}</span>
                  <span className="hb-switcher-blurb">{t.blurb}</span>
                </span>
                {isHere && <Check className="hb-switcher-check" size={14} strokeWidth={2} aria-hidden />}
              </a>
            )
          })}
        </div>
      )}
    </div>
  )
}
