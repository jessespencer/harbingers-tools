import { Moon, Sun } from 'lucide-react'
import { useStore } from '../store'

/** Light / dark switch, styled like the other 32px toolbar chips. */
export function ThemeToggle() {
  const theme = useStore((s) => s.settings.theme ?? 'dark')
  const updateSettings = useStore((s) => s.updateSettings)
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button onClick={() => updateSettings({ theme: next })} data-tip={`${next === 'light' ? 'Light' : 'Dark'} mode`} aria-label={`Switch to ${next} mode`}
      className="h-8 w-8 grid place-items-center rounded-md border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]">
      {theme === 'dark' ? <Moon size={15} strokeWidth={1.75} /> : <Sun size={15} strokeWidth={1.75} />}
    </button>
  )
}
