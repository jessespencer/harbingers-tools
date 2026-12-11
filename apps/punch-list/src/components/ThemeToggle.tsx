import { Moon, Sun, SunMoon } from 'lucide-react'
import { useStore } from '../store'
import { Menu, MenuRadio } from './Menu'
import type { ThemePref } from '../types'

/** The three theme choices, with their icons (the phone board's overflow menu lists them too). */
export const THEME_OPTIONS: { v: ThemePref; name: string; Icon: typeof Sun }[] = [
  { v: 'system', name: 'System', Icon: SunMoon },
  { v: 'light', name: 'Light', Icon: Sun },
  { v: 'dark', name: 'Dark', Icon: Moon },
]

/** Theme menu: the button shows the current choice; the menu lists all three. */
export function ThemeToggle() {
  const theme = useStore((s) => s.settings.theme ?? 'system')
  const updateSettings = useStore((s) => s.updateSettings)
  const current = THEME_OPTIONS.find((o) => o.v === theme) ?? THEME_OPTIONS[0]
  return (
    <Menu label={`Theme: ${current.name}`} width="w-40" icon={<current.Icon size={15} strokeWidth={1.75} />}>
      {(close) => THEME_OPTIONS.map(({ v, name, Icon }) => (
        <MenuRadio key={v} checked={theme === v} onClick={() => { close(); updateSettings({ theme: v }) }}>
          <Icon size={14} strokeWidth={1.75} aria-hidden />{name}
        </MenuRadio>
      ))}
    </Menu>
  )
}
