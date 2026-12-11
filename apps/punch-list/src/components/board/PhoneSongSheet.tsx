import { ChevronLeft, ChevronRight, Lock, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { PhoneCells } from '../../hooks/usePhoneCells'
import { songPhaseGroups } from '../../phoneBoard'
import { pct, songTally } from '../../progress'
import { useStore } from '../../store'
import type { Project } from '../../types'
import { useFocusTrap } from '../../useFocusTrap'
import { IconButton } from '../IconButton'
import { Meter } from '../ProgressBar'
import { SongLockToggle, SongNotesField, SongOrderActions, SongTitleField } from '../SongDrawer'
import { PhonePartRow } from './PhonePartRow'

/** A horizontal swipe further than this moves to the next or previous song. */
const SWIPE = 60

/**
 * One song, full screen over the phone board: its parts grouped by phase, each a row
 * that cycles on tap (hold for the cell menu), then the song panel's own controls.
 * Prev / next buttons and a sideways swipe step through the songs.
 */
export function PhoneSongSheet({ project, songId, onSong, onClose, cells }: {
  project: Project
  songId: string
  onSong: (id: string) => void
  onClose: () => void
  cells: PhoneCells
}) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const trap = useFocusTrap<HTMLDivElement>()
  const scroller = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  // Esc closes the sheet wherever focus is (it can end up on the page after a toast goes),
  // unless the cell menu, the note editor or a confirm dialog is open over it
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const over = [...document.querySelectorAll('[aria-modal="true"], [role="menu"], [role="alertdialog"]')].some((el) => el !== trap.current)
      if (!over) closeRef.current()
    }
    // capture: decide before the menu or note editor handles (and removes) itself
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [trap])
  const i = project.songs.findIndex((s) => s.id === songId)
  const song = project.songs[i]
  if (!song) return null
  const n = project.songs.length
  const t = songTally(project, song, w)
  const go = (d: number) => {
    const next = project.songs[i + d]
    if (!next) return
    onSong(next.id)
    scroller.current?.scrollTo({ top: 0 })
  }

  return (
    <div ref={trap} role="dialog" aria-modal="true" aria-labelledby="song-sheet-title"
      className="fixed inset-0 z-40 bg-[var(--bg)] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sheet-in">
      <div className="shrink-0 h-14 px-2 flex items-center gap-1 border-b border-[var(--line)] bg-[var(--inset)]">
        <IconButton variant="ghost" label="Close" tipKey="Esc" onClick={onClose} className="!size-11"><X size={20} strokeWidth={1.75} /></IconButton>
        <div className="ml-auto flex items-center gap-1">
          <IconButton variant="ghost" label="Previous song" disabled={i === 0} onClick={() => go(-1)} className="!size-11 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--muted)]"><ChevronLeft size={20} strokeWidth={1.75} /></IconButton>
          <span className="font-mono text-[13px] tabular-nums text-[var(--muted)] min-w-12 text-center" aria-label={`Song ${i + 1} of ${n}`}>{i + 1} / {n}</span>
          <IconButton variant="ghost" label="Next song" disabled={i === n - 1} onClick={() => go(1)} className="!size-11 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--muted)]"><ChevronRight size={20} strokeWidth={1.75} /></IconButton>
        </div>
      </div>

      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y"
        onPointerDown={(e) => { if (e.pointerType === 'touch') swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId } }}
        onPointerUp={(e) => {
          const s = swipe.current; swipe.current = null
          if (!s || s.id !== e.pointerId) return
          const dx = e.clientX - s.x, dy = e.clientY - s.y
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) {
            // the lift isn't also a tap on whatever row it ended over
            cells.tap.swallow()
            go(dx < 0 ? 1 : -1)
          }
        }}
        onPointerCancel={() => { swipe.current = null }}>
        <div className="px-4 pt-5 pb-4">
          <div className="flex items-start gap-3">
            <h2 id="song-sheet-title" className="flex-1 min-w-0 text-[24px] leading-[1.15] font-semibold tracking-tight break-words">
              {song.title}
              {song.locked && <span className="inline-flex align-middle ml-2 -mt-1 text-[var(--muted)]" aria-label="Locked"><Lock size={15} strokeWidth={2} /></span>}
            </h2>
            <span className={`font-mono text-[26px] leading-none font-medium tabular-nums pt-0.5 ${t.percent >= 1 ? 'text-[var(--ok-text)]' : ''}`}>{pct(t.percent)}</span>
          </div>
          <div className="mt-3"><Meter t={t} segments={24} height={6} /></div>
        </div>

        <div className="px-3 flex flex-col gap-4">
          {songPhaseGroups(project, song).map((g) => (
            <section key={g.phase.kind} aria-label={`${g.phase.name}, ${g.done} of ${g.total} done`}>
              <div className="px-1 pb-2 flex items-baseline justify-between">
                <h3 className="label">{g.phase.name}</h3>
                <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">{g.done} / {g.total}</span>
              </div>
              <div className="panel rounded-xl overflow-hidden ![background:var(--panel)]">
                {g.columns.map((c) => (
                  <div key={c.id} className="border-t border-[var(--line)] first:border-t-0">
                    <PhonePartRow project={project} song={song} column={c} cells={cells} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section aria-label="Song details" className="px-4 pt-6 pb-8 flex flex-col gap-4">
          <h3 className="label px-0">Song</h3>
          <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Title
            <SongTitleField projectId={project.id} song={song} className="font-medium" />
          </label>
          <SongLockToggle projectId={project.id} song={song} showKey={false} className="min-h-11" />
          <SongNotesField projectId={project.id} song={song} />
          <SongOrderActions projectId={project.id} song={song} onDeleted={onClose} className="" buttonClassName="min-h-11" />
        </section>
      </div>
    </div>
  )
}
