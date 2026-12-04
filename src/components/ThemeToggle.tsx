import { Moon, Sun, SunMoon } from 'lucide-react'
import { useStore } from '../store'
import { IconButton } from './IconButton'
import type { ThemePref } from '../types'

const ORDER: ThemePref[] = ['system', 'light', 'dark']
const NAME: Record<ThemePref, string> = { system: 'System', light: 'Light', dark: 'Dark' }

/** One button that cycles System → Light → Dark. The tooltip says what's on and what's next. */
export function ThemeToggle() {
  const theme = useStore((s) => s.settings.theme ?? 'system')
  const updateSettings = useStore((s) => s.updateSettings)
  const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length]
  const Icon = theme === 'system' ? SunMoon : theme === 'light' ? Sun : Moon
  return (
    <IconButton label={`Theme: ${NAME[theme]}. Switch to ${NAME[next]}`} tip={`Theme: ${NAME[theme]}`} onClick={() => updateSettings({ theme: next })}>
      <Icon size={15} strokeWidth={1.75} />
    </IconButton>
  )
}
