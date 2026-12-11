import type { CellState } from '../types'

/** One LED. `size`: the phone board's small strip LEDs (`xs`, 9px) or its part rows (`lg`, 22px); 15px otherwise. */
export function Led({ state, animate = true, size }: { state: CellState; animate?: boolean; size?: 'xs' | 'lg' }) {
  const sz = size ? ` led-${size}` : ''
  if (state === 'na') return <span className={`led led-na${sz}`} />
  return <span key={state} className={`led ${state === 'done' ? `led-done ${animate ? 'led-pop' : ''}` : state === 'progress' ? 'led-progress' : ''}${sz}`} />
}

export function CellView({
  state, note, whiteboard, selected, cursor,
}: { state: CellState; note?: string; whiteboard: boolean; selected: boolean; cursor: boolean }) {
  const ring = cursor
    ? whiteboard ? 'outline-2 outline-[var(--wb-blue)] -outline-offset-4 rounded-md' : 'outline outline-[1.5px] outline-[var(--text)] -outline-offset-[5px] rounded-md'
    : ''
  const sel = selected ? (whiteboard ? 'bg-[var(--wb-blue)]/15' : 'bg-[var(--led-amber)]/10') : ''

  return (
    // the gridcell around it carries the name (state, note, lock); this is just the picture
    <div aria-hidden className={`relative h-full w-full grid place-items-center select-none ${ring} ${sel}`} data-tip={note}>
      {whiteboard ? <Mark state={state} /> : <Led state={state} />}
      {note && (
        <span className={`absolute top-[7px] right-[7px] size-[5px] rounded-full ${whiteboard ? 'bg-[var(--wb-red)]' : 'bg-[var(--led-blue)] shadow-[0_0_4px_var(--led-blue)]'}`} />
      )}
    </div>
  )
}

function Mark({ state }: { state: CellState }) {
  const base = 'font-marker leading-none'
  switch (state) {
    case 'done':
      return <span key="d" className={`${base} text-[30px] text-[var(--wb-ink)] stroke-in`}>✕</span>
    case 'progress':
      return <span key="p" className={`${base} text-[28px] text-[var(--wb-blue)]`}>/</span>
    case 'next':
      return <span key="n" className={`${base} text-[26px] text-[var(--wb-ink)]/70`}>○</span>
    case 'na':
      return <span key="x" className={`${base} text-[22px] text-[var(--wb-ink)]/25`}>–</span>
  }
}
