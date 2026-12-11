import { useEffect, useState } from 'react'

/** True below 768px: the board switches to a slim song rail. */
export function useNarrow() {
  const q = '(max-width: 767px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}
