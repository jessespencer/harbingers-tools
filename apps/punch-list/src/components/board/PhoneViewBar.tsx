import { Grid3x3 } from 'lucide-react'
import type { PhoneView } from '../../phoneBoard'
import { IconButton } from '../IconButton'

const LISTS: { v: PhoneView; name: string }[] = [
  { v: 'song', name: 'By song' },
  { v: 'part', name: 'By part' },
]

/** The phone board's view switch: By song | By part, and the grid for people who want it. Sticky under the header. */
export function PhoneViewBar({ view, onView, scrolled }: { view: PhoneView; onView: (v: PhoneView) => void; scrolled: boolean }) {
  return (
    <div className={`sticky top-0 z-20 bg-[var(--bg)] px-3 py-2 flex items-center gap-2 border-b transition-[border-color,box-shadow] ${scrolled ? 'border-[var(--line)] shadow-[0_6px_16px_-10px_rgba(0,0,0,.45)]' : 'border-transparent'}`}>
      <div role="group" aria-label="View" className="flex-1 grid grid-cols-2 rounded-lg bg-[var(--inset)] border border-[var(--line)]">
        {LISTS.map(({ v, name }) => {
          const on = view === v
          return (
            // the whole 44px half is the button; the pill inside is the look
            <button key={v} type="button" aria-pressed={on} onClick={() => onView(v)} className="group h-11 p-[3px] rounded-lg !outline-offset-[-3px]">
              <span className={`h-full grid place-items-center rounded-md text-[14px] font-medium transition-colors ${on ? 'bg-[var(--panel-2)] text-[var(--text)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'text-[var(--muted)] group-hover:text-[var(--text)] group-hover:bg-[var(--hover-2)]'}`}>{name}</span>
            </button>
          )
        })}
      </div>
      <IconButton label="Grid view" active={view === 'grid'} aria-pressed={view === 'grid'} onClick={() => onView('grid')} className="!size-11 !rounded-lg">
        <Grid3x3 size={18} strokeWidth={1.75} />
      </IconButton>
    </div>
  )
}
