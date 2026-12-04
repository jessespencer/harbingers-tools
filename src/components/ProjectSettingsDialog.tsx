import { useState } from 'react'
import { useStore } from '../store'
import type { Project, ProjectType } from '../types'
import { ACCENTS } from './NewProjectDialog'

const TYPES: { value: ProjectType; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'ep', label: 'EP' },
  { value: 'album', label: 'Album' },
]

/** Edit a project's title, artist, type (single / EP / album) and colour. */
export function ProjectSettingsDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const updateProject = useStore((s) => s.updateProject)
  const [title, setTitle] = useState(project.title)
  const [artist, setArtist] = useState(project.artist)
  const [type, setType] = useState<ProjectType>(project.type)
  const [accent, setAccent] = useState(project.accent)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    updateProject(project.id, { title: title.trim(), artist: artist.trim(), type, accent })
    onClose()
  }

  const input = 'w-full font-sans normal-case tracking-normal rounded-md bg-[var(--bg)] border border-[var(--line)] px-3 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--focus)]'
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={onClose}>
      <form
        onSubmit={save}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }}
        className="w-full max-w-md rounded-xl bg-[var(--panel)] border border-[var(--line)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Project settings</h2>
          <button type="button" onClick={onClose} className="text-[var(--muted)] hover:text-[var(--text)]">✕</button>
        </div>

        <label className="label flex flex-col gap-1.5">Title
          <input autoFocus className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="label flex flex-col gap-1.5">Artist
          <input className={input} value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Optional" />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="label">Type</span>
          <div className="grid grid-cols-3 rounded-md bg-[var(--bg)] border border-[var(--line)] p-0.5">
            {TYPES.map((t) => (
              <button type="button" key={t.value} onClick={() => setType(t.value)}
                className={`h-8 rounded-[5px] text-sm ${type === t.value ? 'bg-[var(--panel-2)] text-[var(--text)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="label">Colour</span>
          <div className="flex items-center gap-2">
            {ACCENTS.map((a) => (
              <button type="button" key={a} onClick={() => setAccent(a)} aria-label={`Colour ${a}`}
                className={`size-6 rounded-full border-2 ${a === accent ? 'border-[var(--text)]' : 'border-transparent'}`} style={{ background: a }} />
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md text-[var(--muted)] hover:text-[var(--text)]">Cancel</button>
          <button className="px-4 py-2 text-sm rounded-md bg-[var(--text)] text-[var(--bg)] font-medium disabled:opacity-40" disabled={!title.trim()}>Save</button>
        </div>
      </form>
    </div>
  )
}
