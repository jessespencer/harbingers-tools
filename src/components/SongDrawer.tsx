import { Lock, LockOpen, X } from 'lucide-react'
import { useStore } from '../store'
import { songTally, pct } from '../progress'
import { ProgressBar } from './ProgressBar'
import { cellKey, type Project } from '../types'
import { ask } from './Dialog'

export function SongDrawer({ project, songId, onClose }: { project: Project; songId: string; onClose: () => void }) {
  const song = project.songs.find((s) => s.id === songId)
  const w = useStore((s) => s.settings.inProgressWeight)
  const { updateSong, deleteSong, moveSong } = useStore()
  if (!song) return null
  const t = songTally(project, song, w)
  const notes = project.columns
    .map((c) => ({ col: c.name, note: project.cells[cellKey(song.id, c.id)]?.note }))
    .filter((n) => n.note)

  const input = 'w-full rounded-md bg-[var(--bg)] border border-[var(--line)] px-3 py-2 text-sm outline-none focus:border-[var(--focus)]'
  return (
    <>
      <aside
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }}
        className="fixed inset-0 z-40 w-full md:static md:z-auto md:w-[380px] shrink-0 h-full bg-[var(--panel)] border-l border-[var(--line)] p-6 flex flex-col gap-5 overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)]">Song</span>
          <button onClick={onClose} data-tip="Close" data-tip-key="Esc" aria-label="Close" className="size-7 grid place-items-center rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]"><X size={16} strokeWidth={1.75} /></button>
        </div>
        <input className={`${input} text-lg font-semibold`} value={song.title}
          onChange={(e) => updateSong(project.id, song.id, { title: e.target.value })} />
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-sm"><span className="text-[var(--muted)]">Progress</span><span className="tabular-nums">{pct(t.percent)}</span></div>
          <ProgressBar t={t} accent={project.accent} />
        </div>
        <button
          onClick={() => updateSong(project.id, song.id, { locked: !song.locked })}
          className={`rounded-md border px-3 py-2 text-sm text-left ${song.locked ? 'border-[var(--ok)]/40 bg-[var(--ok)]/10 text-[var(--ok)]' : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)]'}`}
        >
          <span className="flex items-center gap-2">{song.locked ? <><Lock size={14} strokeWidth={2} />Locked: you’re happy with this one</> : <><LockOpen size={14} strokeWidth={2} />Not locked yet</>}<kbd className="ml-auto">L</kbd></span>
        </button>
        <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Notes
          <textarea className={`${input} h-36 resize-none`} value={song.notes} placeholder="Refs, ideas, what’s left…"
            onChange={(e) => updateSong(project.id, song.id, { notes: e.target.value })} />
        </label>
        {notes.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs text-[var(--muted)]">Part notes</span>
            {notes.map((n) => (
              <div key={n.col} className="text-sm rounded-md bg-[var(--bg)] border border-[var(--line)] px-3 py-2">
                <span className="text-[var(--muted)] text-xs block">{n.col}</span>{n.note}
              </div>
            ))}
          </div>
        )}
        <div className="mt-auto flex gap-2 text-sm">
          <button className="px-3 py-1.5 rounded-md border border-[var(--line)] hover:border-[var(--focus)]" onClick={() => moveSong(project.id, song.id, -1)}>↑ Move up</button>
          <button className="px-3 py-1.5 rounded-md border border-[var(--line)] hover:border-[var(--focus)]" onClick={() => moveSong(project.id, song.id, 1)}>↓ Move down</button>
          <button className="ml-auto px-3 py-1.5 rounded-md text-[var(--danger)] hover:bg-[var(--danger)]/10"
            onClick={async () => { if (await ask({ title: `Delete “${song.title}”?`, body: 'Its parts, notes and progress go with it.', confirmLabel: 'Delete song', danger: true })) { deleteSong(project.id, song.id); onClose() } }}>Delete</button>
        </div>
      </aside>
    </>
  )
}
