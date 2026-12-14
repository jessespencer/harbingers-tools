import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Check, Moon, Sun, SunMoon } from 'lucide-react'
import { TOOLS, ToolSwitcher, toolHref } from '@harbingers/ui'
import { useTheme, type Theme } from './theme'

const WEBSITE = 'https://weareharbingers.com'
const SOURCE = 'https://github.com/jessespencer/harbingers-tools'

/** The three theme choices, in the tools' order and with their icons. */
const THEMES: { v: Theme; name: string; Icon: typeof Sun }[] = [
  { v: 'system', name: 'System', Icon: SunMoon },
  { v: 'light', name: 'Light', Icon: Sun },
  { v: 'dark', name: 'Dark', Icon: Moon },
]

export function App() {
  return (
    <>
      <a className="skip" href="#tools">Skip to the tools</a>
      <div className="shell">
      <header className="bar">
        <Tip text="Switch tool">
          <ToolSwitcher current="home" />
        </Tip>
        <ThemeMenu />
      </header>
      <main id="tools" className="page" tabIndex={-1}>
        <h1>Tools for the studio</h1>
        <p className="lede">Small and free. Each one runs in your browser and saves on this device.</p>
        <ul className="grid" role="list">
          {TOOLS.map((t) => (
            <li key={t.id}>
              <a className="card" href={toolHref(t)}>
                <img src={`${toolHref(t)}og.png`} alt="" width={1200} height={630} />
                <span className="card-body">
                  <span className="card-name">{t.name}</span>
                  <span className="card-blurb">{t.blurb}</span>
                  <span className="card-open">Open <ArrowRight size={16} strokeWidth={1.75} aria-hidden /></span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </main>
      <footer className="foot">
        <a href={WEBSITE}>weareharbingers.com <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden /></a>
        <a href={SOURCE}>Source on GitHub <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden /></a>
      </footer>
      </div>
    </>
  )
}

/** Theme menu, as in the tools: the button shows the current choice; the menu lists all three. */
function ThemeMenu() {
  const [theme, setTheme] = useTheme()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const current = THEMES.find((o) => o.v === theme) ?? THEMES[0]
  const close = (refocus = true) => { setOpen(false); if (refocus) trigger.current?.focus() }

  // open on the current choice; a click anywhere else closes it
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panel.current?.contains(t) && !trigger.current?.contains(t)) close(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(panel.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => { e.preventDefault(); items[(n + items.length) % items.length]?.focus() }
    switch (e.key) {
      case 'ArrowDown': return go(i + 1)
      case 'ArrowUp': return go(i < 0 ? -1 : i - 1)
      case 'Home': return go(0)
      case 'End': return go(-1)
      case 'Escape': case 'Tab': e.preventDefault(); close(); return
    }
  }

  return (
    <div className="menu">
      <Tip text={`Theme: ${current.name}`} hidden={open}>
        <button
          ref={trigger}
          type="button"
          className="icon-btn"
          aria-label={`Theme: ${current.name}`}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <current.Icon size={15} strokeWidth={1.75} aria-hidden />
        </button>
      </Tip>
      {open && (
        <div ref={panel} role="menu" aria-label="Theme" className="menu-panel" onKeyDown={onKeyDown}>
          {THEMES.map(({ v, name, Icon }) => (
            <button
              key={v}
              type="button"
              role="menuitemradio"
              aria-checked={theme === v}
              className="menu-item"
              onClick={() => { setTheme(v); close() }}
            >
              <span className="menu-check">{theme === v && <Check size={14} strokeWidth={2} aria-hidden />}</span>
              <Icon size={14} strokeWidth={1.75} aria-hidden />
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** A styled tooltip: shows after a short delay on hover or keyboard focus, hides at once, Esc dismisses. */
function Tip({ text, hidden, children }: { text: string; hidden?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const host = useRef<HTMLSpanElement>(null)
  // quiet while the control it labels has its menu open
  const open = () => !!host.current?.querySelector('[aria-expanded="true"]')
  const show = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { if (!open()) setShown(true) }, 350) }
  const hide = () => { window.clearTimeout(timer.current); setShown(false) }
  useEffect(() => {
    if (!shown) return
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') hide() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <span
      ref={host}
      className="tip-host"
      onPointerEnter={show}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) show() }}
      onClick={hide}
      onBlur={hide}
    >
      {children}
      {shown && !hidden && !open() && <span className="tip" role="tooltip">{text}</span>}
    </span>
  )
}
