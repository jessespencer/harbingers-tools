import { useEffect, useState } from 'react'
import { Dashboard } from './components/Dashboard'
import { Board } from './components/Board'
import { useStore } from './store'
import { startSync } from './sync'
import { ConflictBanner } from './components/SyncStatus'
import { DialogHost } from './components/Dialog'
import { TooltipLayer } from './components/Tooltip'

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
  const route = useHashRoute()
  const theme = useStore((s) => s.settings.theme ?? 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  const projects = useStore((s) => s.projects)
  const m = route.match(/^\/p\/([^/]+)/)
  if (m) {
    const project = projects.find((p) => p.id === m[1])
    if (project) return <><Board project={project} /><ConflictBanner /><DialogHost /><TooltipLayer /></>
  }
  return <><Dashboard /><ConflictBanner /><DialogHost /><TooltipLayer /></>
}
