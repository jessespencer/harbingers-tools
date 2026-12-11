import { useState } from 'react'

export function InlineInput({ initial = '', placeholder, onSubmit, onCancel, keepOpen, small }: {
  initial?: string; placeholder?: string; onSubmit: (v: string) => void; onCancel: () => void; keepOpen?: boolean; small?: boolean
}) {
  const [v, setV] = useState(initial)
  return (
    <input autoFocus value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => (keepOpen ? onCancel() : onSubmit(v.trim()))}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') { onSubmit(v.trim()); if (keepOpen) setV('') }
        if (e.key === 'Escape') onCancel()
      }}
      className={`field ${small ? '!px-1.5 !py-1 !text-xs' : ''}`} />
  )
}
