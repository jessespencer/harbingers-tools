import { useEffect, useState } from 'react'
import { Dashboard } from './components/Dashboard'
import { Board } from './components/Board'
import { useStore } from './store'
import { startSync } from './sync'
import { ConflictBanner } from './components/SyncStatus'
import { DialogHost } from './components/Dialog'
import { TooltipLayer } from './components/Tooltip'
import { ToastHost } from './components/Toasts'
import { WelcomeHost } from './components/LocalNotice'
import { ErrorBoundary } from './components/ErrorBoundary'

startSync()

function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const on = () => setHash(window.location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#/, '') || '/'
}

export const navigate = (path: string) => {
  window.location.hash = path
}

export default function App() {
  return <ErrorBoundary><Routes /></ErrorBoundary>
}

function Routes() {
  const route = useHashRoute()
  // a new page starts at the top
  useEffect(() => { window.scrollTo(0, 0) }, [route])
  const theme = useStore((s) => s.settings.theme ?? 'system')
  useEffect(() => {
    // 'system' follows the OS, and keeps following it while the app is open
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const root = document.documentElement
      const next = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme
      if (root.dataset.theme === next) return
      // swap colors in one frame: no transitions fading through the old theme
      root.classList.add('theme-switching')
      root.dataset.theme = next
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
    }
    apply()
    if (theme !== 'system') return
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  const projects = useStore((s) => s.projects)
  const m = route.match(/^\/p\/([^/]+)/)
  if (m) {
    const project = projects.find((p) => p.id === m[1])
    if (project) return <><SkipLink /><Board key={project.id} project={project} /><ConflictBanner /><WelcomeHost /><DialogHost /><TooltipLayer /><ToastHost /></>
  }
  return <><SkipLink /><Dashboard /><ConflictBanner /><WelcomeHost /><DialogHost /><TooltipLayer /><ToastHost /></>
}

/** First Tab stop: jumps past the toolbar. (Hash routing, so it moves focus instead of following #main.) */
function SkipLink() {
  return (
    <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-md focus:bg-[var(--panel-2)] focus:border focus:border-[var(--line-2)] focus:text-sm">
      Skip to content
    </a>
  )
}
