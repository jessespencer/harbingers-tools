import { useEffect, useState } from 'react'

/** Whether a media query matches, kept up to date. */
function useMedia(q: string) {
  const [match, setMatch] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setMatch(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [q])
  return match
}

/** True below 768px: the board switches to a slim song rail. */
export const useNarrow = () => useMedia('(max-width: 767px)')

/** True below 640px (Tailwind's `sm`): a phone, where the board becomes lists. */
export const usePhone = () => useMedia('(max-width: 639px)')
