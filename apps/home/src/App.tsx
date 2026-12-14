import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Moon, Sun, SunMoon } from 'lucide-react'
import { TOOLS, toolHref } from '@harbingers/ui/tools'
import logo from './harbingers-logo.svg'
import { useTheme, type Theme } from './theme'

const WEBSITE = 'https://weareharbingers.com'
const SOURCE = 'https://github.com/jessespencer/harbingers-tools'

const THEMES: { v: Theme; label: string; icon: ReactNode }[] = [
  { v: 'system', label: 'System theme', icon: <SunMoon size={16} strokeWidth={1.75} aria-hidden /> },
  { v: 'light', label: 'Light theme', icon: <Sun size={16} strokeWidth={1.75} aria-hidden /> },
  { v: 'dark', label: 'Dark theme', icon: <Moon size={16} strokeWidth={1.75} aria-hidden /> },
]

export function App() {
  return (
    <>
      <a className="skip" href="#tools">Skip to the tools</a>
      <header className="bar">
        <a className="mark" href={WEBSITE} aria-label="Harbingers website">
          <span className="wordmark" aria-hidden style={{ mask: `url(${logo}) center / contain no-repeat`, WebkitMask: `url(${logo}) center / contain no-repeat` }} />
        </a>
        <ThemeSwitch />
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
    </>
  )
}

function ThemeSwitch() {
  const [theme, setTheme] = useTheme()
  return (
    <div className="switch" role="radiogroup" aria-label="Theme">
      {THEMES.map((o) => (
        <Tip key={o.v} text={o.label}>
          <button
            type="button"
            role="radio"
            aria-checked={theme === o.v}
            aria-label={o.label}
            className="switch-btn"
            onClick={() => setTheme(o.v)}
          >
            {o.icon}
          </button>
        </Tip>
      ))}
    </div>
  )
}

/** A styled tooltip: shows after a short delay on hover or keyboard focus, hides at once, Esc dismisses. */
function Tip({ text, children }: { text: string; children: ReactNode }) {
  const [shown, setShown] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const show = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setShown(true), 350) }
  const hide = () => { window.clearTimeout(timer.current); setShown(false) }
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') hide() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <span
      className="tip-host"
      onPointerEnter={show}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) show() }}
      onBlur={hide}
    >
      {children}
      {shown && <span className="tip" role="tooltip">{text}</span>}
    </span>
  )
}
