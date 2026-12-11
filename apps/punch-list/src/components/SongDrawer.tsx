import { confirmDelete } from './Toasts'
import { IconButton } from './IconButton'
import { Lock, LockOpen, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from '../store'
import { songTally, pct } from '../progress'
import { ProgressBar } from './ProgressBar'
import { cellKey, type Project, type Song } from '../types'

// The song panel's controls, shared by the desktop drawer and the phone's song sheet.

const input = 'field'

const useSongActions = () => useStore(useShallow((s) => ({ updateSong: s.updateSong, deleteSong: s.deleteSong, moveSong: s.moveSong })))

/** The song's title, edited in place. */
export function SongTitleField({ projectId, song, className = '', ...rest }: { projectId: string; song: Song; className?: string; 'aria-label'?: string }) {
  const { updateSong } = useSongActions()
  return (
    <input className={`${input} ${className}`} value={song.title} {...rest}
      onChange={(e) => updateSong(projectId, song.id, { title: e.target.value })} />
  )
}

/** Lock (signed off: its cells don't change) or unlock the song. */
export function SongLockToggle({ projectId, song, showKey = true, className = '' }: { projectId: string; song: Song; showKey?: boolean; className?: string }) {
  const { updateSong } = useSongActions()
  return (
    <button
      onClick={() => updateSong(projectId, song.id, { locked: !song.locked })}
      aria-pressed={showKey ? undefined : song.locked}
      className={`rounded-md border px-3 py-2 text-sm text-left ${song.locked ? 'border-[var(--ok)]/40 bg-[var(--ok)]/10 text-[var(--ok-text)]' : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)]'} ${className}`}
    >
      <span className="flex items-center gap-2">{song.locked ? <><Lock size={14} strokeWidth={2} />Locked: you’re happy with this one</> : <><LockOpen size={14} strokeWidth={2} />Not locked yet</>}{showKey && <kbd className="ml-auto">L</kbd>}</span>
    </button>
  )
}

/** The song's own notes. */
export function SongNotesField({ projectId, song }: { projectId: string; song: Song }) {
  const { updateSong } = useSongActions()
  return (
    <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Notes
      <textarea className={`${input} h-36 resize-none`} value={song.notes} placeholder="Refs, ideas, what’s left…"
        onChange={(e) => updateSong(projectId, song.id, { notes: e.target.value })} />
    </label>
  )
}

/** Move up / down and Delete (asks first, then offers Undo). `onDeleted` runs once it's gone. */
export function SongOrderActions({ projectId, song, onDeleted, className = 'mt-auto', buttonClassName = '' }: {
  projectId: string; song: Song; onDeleted: () => void; className?: string; buttonClassName?: string
}) {
  const { deleteSong, moveSong } = useSongActions()
  return (
    <div className={`${className} flex gap-2 text-sm`}>
      <button className={`px-3 py-1.5 rounded-md border border-[var(--line)] hover:border-[var(--focus)] ${buttonClassName}`} onClick={() => moveSong(projectId, song.id, -1)}>↑ Move up</button>
      <button className={`px-3 py-1.5 rounded-md border border-[var(--line)] hover:border-[var(--focus)] ${buttonClassName}`} onClick={() => moveSong(projectId, song.id, 1)}>↓ Move down</button>
      <button className={`ml-auto px-3 py-1.5 rounded-md text-[var(--danger-text)] hover:bg-[var(--danger)]/10 ${buttonClassName}`}
        onClick={async () => {
          const ok = await confirmDelete({
            projectId, title: `Delete “${song.title}”?`, done: `Deleted “${song.title}”`,
            body: 'Its marks, notes and lock go with it.',
          }, () => deleteSong(projectId, song.id))
          if (ok) onDeleted()
        }}>Delete…</button>
    </div>
  )
}

export function SongDrawer({ project, songId, onClose }: { project: Project; songId: string; onClose: () => void }) {
  const song = project.songs.find((s) => s.id === songId)
  const w = useStore((s) => s.settings.inProgressWeight)
  if (!song) return null
  const t = songTally(project, song, w)
  const notes = project.columns
    .map((c) => ({ col: c.name, note: project.cells[cellKey(song.id, c.id)]?.note }))
    .filter((n) => n.note)

  return (
    <>
      <aside
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }}
        className="fixed inset-0 z-40 w-full md:static md:z-auto md:w-[380px] shrink-0 h-full bg-[var(--panel)] border-l border-[var(--line)] p-6 flex flex-col gap-5 overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)]">Song</span>
          <IconButton variant="ghost" label="Close" tipKey="Esc" onClick={onClose}><X size={16} strokeWidth={1.75} /></IconButton>
        </div>
        <SongTitleField projectId={project.id} song={song} className="text-lg font-semibold" />
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-sm"><span className="text-[var(--muted)]">Progress</span><span className="tabular-nums">{pct(t.percent)}</span></div>
          <ProgressBar t={t} accent={project.accent} />
        </div>
        <SongLockToggle projectId={project.id} song={song} />
        <SongNotesField projectId={project.id} song={song} />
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
        <SongOrderActions projectId={project.id} song={song} onDeleted={onClose} />
      </aside>
    </>
  )
}
