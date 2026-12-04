import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import { uploadArtwork } from '../artwork'
import { Cover } from './Cover'
import { useStore } from '../store'
import type { Project, ProjectType } from '../types'
import { ACCENTS } from './NewProjectDialog'

const TYPES: { value: ProjectType; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'ep', label: 'EP' },
  { value: 'album', label: 'Album' },
]

/** Edit a project's title, artist, type (single / EP / album), colour and artwork. */
export function ProjectSettingsDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const updateProject = useStore((s) => s.updateProject)
  const [title, setTitle] = useState(project.title)
  const [artist, setArtist] = useState(project.artist)
  const [type, setType] = useState<ProjectType>(project.type)
  const [accent, setAccent] = useState(project.accent)
  const [artwork, setArtwork] = useState(project.artwork)
  const [uploading, setUploading] = useState(false)
  const [artError, setArtError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setArtError(''); setUploading(true)
    try { setArtwork(await uploadArtwork(file)) }
    catch (e) { setArtError((e as Error).message) }
    finally { setUploading(false) }
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    updateProject(project.id, { title: title.trim(), artist: artist.trim(), type, accent, artwork })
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
          <button type="button" onClick={onClose} data-tip="Close" aria-label="Close" className="size-7 grid place-items-center rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]"><X size={16} strokeWidth={1.75} /></button>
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

        <div className="flex flex-col gap-1.5">
          <span className="label">Artwork</span>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); pick(e.dataTransfer.files[0]) }}
            className={`flex items-center gap-4 rounded-md border border-dashed p-3 transition-colors ${dragOver ? 'border-[var(--focus)] bg-[var(--hover)]' : 'border-[var(--line)]'}`}>
            <div className="relative">
              <Cover project={{ ...project, title, accent, artwork }} size={72} />
              {uploading && <div className="absolute inset-0 grid place-items-center rounded-md bg-[var(--overlay)]"><span className="led led-progress animate-pulse" /></div>}
            </div>
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex gap-2">
                <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()}
                  className="h-8 px-3 rounded-md text-sm border border-[var(--line-2)] bg-[var(--panel-2)] hover:border-[var(--muted)] disabled:opacity-50">
                  {uploading ? 'Uploading…' : artwork ? 'Replace…' : 'Choose image…'}
                </button>
                {artwork && !uploading && (
                  <button type="button" onClick={() => setArtwork(undefined)}
                    className="h-8 px-3 rounded-md text-sm text-[var(--muted)] hover:text-[var(--text)]">Remove</button>
                )}
              </div>
              <span className={`text-xs ${artError ? 'text-[var(--danger)]' : 'text-[var(--faint)]'}`}>{artError || 'Or drop an image here. JPEG, PNG or WebP.'}</span>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden
              onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md text-[var(--muted)] hover:text-[var(--text)]">Cancel</button>
          <button className="px-4 py-2 text-sm rounded-md bg-[var(--text)] text-[var(--bg)] font-medium disabled:opacity-40" disabled={!title.trim() || uploading}>Save</button>
        </div>
      </form>
    </div>
  )
}
