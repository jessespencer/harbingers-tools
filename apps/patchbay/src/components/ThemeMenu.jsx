import { Moon, Sun, SunMoon } from 'lucide-react';
import { setThemePref, useThemePref } from '../theme';
import { Menu, MenuRadio } from './Menu';

const OPTIONS = [
  { v: 'system', name: 'System', Icon: SunMoon },
  { v: 'light', name: 'Light', Icon: Sun },
  { v: 'dark', name: 'Dark', Icon: Moon },
];

/** The button shows the current choice; the menu lists all three. */
export function ThemeMenu() {
  const pref = useThemePref();
  const current = OPTIONS.find((o) => o.v === pref) ?? OPTIONS[0];
  return (
    <Menu label={`Theme: ${current.name}`} width="w-40" icon={<current.Icon size={15} strokeWidth={1.75} aria-hidden />}>
      {(close) => OPTIONS.map((o) => (
        <MenuRadio key={o.v} checked={pref === o.v} onClick={() => { close(); setThemePref(o.v); }}>
          <o.Icon size={14} strokeWidth={1.75} aria-hidden />{o.name}
        </MenuRadio>
      ))}
    </Menu>
  );
}
