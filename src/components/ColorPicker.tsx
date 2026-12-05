/** Project colors. An empty string means no color: the project stays neutral. */
export const ACCENTS = ['#f59e0b', '#22c55e', '#38bdf8', '#f472b6', '#a78bfa', '#f87171', '#e5e7eb']
const NAMES: Record<string, string> = {
  '#f59e0b': 'Amber', '#22c55e': 'Green', '#38bdf8': 'Sky', '#f472b6': 'Pink',
  '#a78bfa': 'Violet', '#f87171': 'Red', '#e5e7eb': 'White',
}

/** Pick a project's color, or none. */
export function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const swatch = 'hit size-6 rounded-full border-2 transition-[border-color,transform] hover:scale-110'
  const ring = (on: boolean) => (on ? 'border-[var(--text)]' : 'border-transparent')
  return (
    <div role="radiogroup" aria-label="Color" className="flex items-center gap-2 flex-wrap">
      <button type="button" role="radio" aria-checked={!value} aria-label="No color" data-tip="No color" onClick={() => onChange('')}
        className={`${swatch} ${ring(!value)} grid place-items-center`}>
        {/* an empty ring with a slash, the usual "none" swatch */}
        <span aria-hidden className="relative size-full rounded-full border border-[var(--border-field)] overflow-hidden">
          <span className="absolute left-1/2 top-[-20%] h-[140%] w-px bg-[var(--muted)] rotate-45" />
        </span>
      </button>
      {ACCENTS.map((a) => (
        <button type="button" role="radio" key={a} aria-checked={a === value} aria-label={NAMES[a] ?? a} data-tip={NAMES[a] ?? a}
          onClick={() => onChange(a)} className={`${swatch} ${ring(a === value)}`} style={{ background: a }} />
      ))}
    </div>
  )
}
