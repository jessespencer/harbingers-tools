import { useStore } from '../store'

/** Light / dark switch, styled like the other 32px toolbar chips. */
export function ThemeToggle() {
  const theme = useStore((s) => s.settings.theme ?? 'dark')
  const updateSettings = useStore((s) => s.updateSettings)
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button onClick={() => updateSettings({ theme: next })} title={`Switch to ${next} mode`} aria-label={`Switch to ${next} mode`}
      className="h-8 w-8 grid place-items-center rounded-md border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]">
      {theme === 'dark' ? (
        // moon
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      ) : (
        // sun
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      )}
    </button>
  )
}
