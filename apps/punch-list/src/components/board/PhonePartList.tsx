import { Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { PhoneCells } from '../../hooks/usePhoneCells'
import { partCounts, partSummary } from '../../phoneBoard'
import { phasesOf } from '../../progress'
import type { Project } from '../../types'
import { PhonePartRow } from './PhonePartRow'

/**
 * By part: a chip per column (with how many songs still need it), then every song's
 * cell for the picked part as a row. Tap cycles, hold opens the cell menu.
 */
export function PhonePartList({ project, partId, onPart, cells }: {
  project: Project
  partId: string
  onPart: (id: string) => void
  cells: PhoneCells
}) {
  const counts = partCounts(project)
  const col = project.columns.find((c) => c.id === partId) ?? project.columns[0]
  const chips = useRef<HTMLDivElement>(null)
  // keep the picked chip in view (on open, and when it changes)
  useEffect(() => {
    chips.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [col?.id])

  if (!col) return <div className="panel rounded-xl px-6 py-10 text-center text-sm text-[var(--muted)]">No parts yet. Add columns from the grid view.</div>
  const phases = phasesOf(project).filter((ph) => project.columns.some((c) => c.kind === ph.kind))

  return (
    <div className="flex flex-col gap-3">
      <div ref={chips} role="group" aria-label="Part" className="-mx-3 px-3 -my-1 py-1 flex items-center gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] snap-x scroll-px-3">
        {phases.map((ph, i) => (
          <div key={ph.kind} className="flex items-center gap-2 shrink-0">
            {i > 0 && <span aria-hidden className="h-5 w-px bg-[var(--line-2)] mx-0.5" />}
            {project.columns.filter((c) => c.kind === ph.kind).map((c) => {
              const on = c.id === col.id
              const left = counts[c.id]
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => onPart(c.id)}
                  aria-label={`${c.name}, ${left ? `${left} ${left === 1 ? 'song' : 'songs'} still need it` : 'none left'}`}
                  className={`snap-start shrink-0 h-11 pl-3.5 pr-3 rounded-full border flex items-center gap-2 text-[14px] whitespace-nowrap transition-colors ${on ? 'border-[var(--text)] bg-[var(--panel-2)] text-[var(--text)] font-medium' : 'border-[var(--line-2)] text-[var(--text)]/85 hover:bg-[var(--hover-2)] hover:text-[var(--text)]'}`}>
                  {c.name}
                  {left
                    ? <span aria-hidden className="min-w-5 h-5 px-1.5 rounded-full grid place-items-center font-mono text-[11px] tabular-nums bg-[var(--inset)] text-[var(--muted)]">{left}</span>
                    : <Check aria-hidden size={14} strokeWidth={2.5} className="text-[var(--ok-text)]" />}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      <div className="label px-1">{partSummary(project, col)}</div>

      <div className="panel rounded-xl overflow-hidden ![background:var(--panel)]">
        {project.songs.length === 0 && <div className="px-6 py-10 text-center text-sm text-[var(--muted)]">No songs yet. Add one in By song.</div>}
        {project.songs.map((s, i) => (
          <div key={s.id} className="border-t border-[var(--line)] first:border-t-0">
            <PhonePartRow project={project} song={s} column={col} cells={cells} number={i + 1} minH={64} />
          </div>
        ))}
      </div>
    </div>
  )
}
