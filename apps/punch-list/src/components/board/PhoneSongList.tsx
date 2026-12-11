import { Check, ChevronRight, Lock } from 'lucide-react'
import { useState } from 'react'
import { songRowLabel, songPhaseGroups, isWaiting } from '../../phoneBoard'
import { pct, readyToMix, songDone, songTally, stateOf } from '../../progress'
import { useStore } from '../../store'
import type { Project, Song } from '../../types'
import { Led } from '../CellView'
import { InlineInput } from './InlineInput'

/**
 * By song: a row per song with its full title, %, and a strip of small LEDs (one per
 * column, a gap between phases). A tap opens the song sheet. The add-song row is last.
 */
export function PhoneSongList({ project, songs, filtered, glow, onOpen }: {
  project: Project
  /** The songs to show (the column filter may have narrowed them). */
  songs: Song[]
  filtered: boolean
  glow: Set<string>
  onOpen: (songId: string) => void
}) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const addSong = useStore((s) => s.addSong)
  const [adding, setAdding] = useState(false)

  return (
    <div className="panel rounded-xl overflow-hidden ![background:var(--panel)]">
      {songs.map((s) => {
        const t = songTally(project, s, w)
        const finished = songDone(project, s)
        const ready = readyToMix(project, s)
        const n = project.songs.indexOf(s) + 1
        return (
          <button key={s.id} type="button" data-song-row={s.id} onClick={() => onOpen(s.id)}
            aria-label={songRowLabel(s, t.percent, { done: t.done, applicable: t.applicable, finished, ready })}
            className={`w-full min-h-[76px] px-4 py-3 flex flex-col gap-2.5 text-left border-t border-[var(--line)] first:border-t-0 !outline-offset-[-3px] transition-colors hover:bg-[var(--hover-2)] active:bg-[var(--hover-2)] ${glow.has(s.id) ? 'row-glow' : ''}`}>
            <span aria-hidden className="w-full flex items-start gap-3">
              <span className="font-mono text-[12px] text-[var(--muted)] tabular-nums w-5 shrink-0 pt-[3px]">{String(n).padStart(2, '0')}</span>
              <span className="flex-1 min-w-0 text-[16px] leading-snug font-medium break-words">
                {s.title}
                {s.locked && <Lock size={12} strokeWidth={2} className="inline-block ml-1.5 -mt-0.5 text-[var(--muted)]" />}
              </span>
              {finished
                ? <Check size={14} strokeWidth={2.5} className="shrink-0 mt-[3px] text-[var(--ok-text)]" />
                : ready && <span className="shrink-0 pt-[3px] font-mono text-[9.5px] tracking-wider text-[var(--ok-text)]">RDY</span>}
              <span className={`shrink-0 font-mono text-[14px] tabular-nums ${t.percent >= 1 ? 'text-[var(--ok-text)]' : 'text-[var(--muted)]'}`}>{pct(t.percent)}</span>
              <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 mt-[2px] -mr-1 text-[var(--muted)]" />
            </span>
            {/* read-only: the row's name carries the numbers */}
            {/* each phase sits on its own track, so the groups read as one segmented bar */}
            <span aria-hidden className="flex flex-wrap items-center gap-x-1 gap-y-1.5 pl-8">
              {songPhaseGroups(project, s).map((g) => (
                <span key={g.phase.kind} className="phase-track flex items-center gap-[4px] h-[15px] px-[3px] rounded-full">
                  {g.columns.map((c) => {
                    const st = stateOf(project, s.id, c.id)
                    return <span key={c.id} className={`grid ${isWaiting(project, s, c, st) ? 'opacity-35' : ''}`}><Led state={st} size="xs" animate={false} /></span>
                  })}
                </span>
              ))}
            </span>
          </button>
        )
      })}

      {filtered && songs.length === 0 && (
        <div className="px-6 py-10 flex flex-col items-center gap-2 text-center">
          <span className="led led-done" />
          <div className="text-sm font-medium">Nothing left to do for this part</div>
        </div>
      )}
      {!filtered && project.songs.length === 0 && !adding && (
        <div className="px-6 py-10 text-center text-sm text-[var(--muted)]">No songs yet. Add the first one below.</div>
      )}
      {!filtered && (
        <div className={`${project.songs.length ? 'border-t border-[var(--line)]' : ''} px-4 py-2`}>
          {adding ? (
            <div className="py-1"><InlineInput placeholder="Song title" keepOpen
              onSubmit={(v) => v && addSong(project.id, v)} onCancel={() => setAdding(false)} /></div>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="h-11 -mx-2 px-2 rounded-md label hover:!text-[var(--text)] hover:bg-[var(--hover-2)]">+ Add song</button>
          )}
        </div>
      )}
    </div>
  )
}
