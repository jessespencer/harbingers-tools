import { Moon, Sun, SunMoon } from 'lucide-react'
import { useStore } from '../store'
import { Menu, MenuRadio } from './Menu'
import type { ThemePref } from '../types'

const OPTIONS: { v: ThemePref; name: string; Icon: typeof Sun }[] = [
  { v: 'system', name: 'System', Icon: SunMoon },
  { v: 'light', name: 'Light', Icon: Sun },
  { v: 'dark', name: 'Dark', Icon: Moon },
]

/** Theme menu: the button shows the current choice; the menu lists all three. */
export function ThemeToggle() {
  const theme = useStore((s) => s.settings.theme ?? 'system')
  const updateSettings = useStore((s) => s.updateSettings)
  const current = OPTIONS.find((o) => o.v === theme) ?? OPTIONS[0]
  return (
    <Menu label={`Theme: ${current.name}`} width="w-40" icon={<current.Icon size={15} strokeWidth={1.75} />}>
      {(close) => OPTIONS.map(({ v, name, Icon }) => (
        <MenuRadio key={v} checked={theme === v} onClick={() => { close(); updateSettings({ theme: v }) }}>
          <Icon size={14} strokeWidth={1.75} aria-hidden />{name}
        </MenuRadio>
      ))}
    </Menu>
  )
}
