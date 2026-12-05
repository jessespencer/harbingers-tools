import { useFocusTrap } from '../useFocusTrap'
import { IconButton } from './IconButton'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { coverFromLink, isReleaseLink, uploadArtwork } from '../artwork'
import { Cover } from './Cover'
import { useStore } from '../store'
import type { Project, ProjectType } from '../types'
import { parseYear } from '../progress'
import { ColorPicker } from './ColorPicker'

const TYPES: { value: ProjectType; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'ep', label: 'EP' },
  { value: 'album', label: 'Album' },
]

/** Edit a project's title, artist, type (single / EP / album), color and artwork. */
/** `focus="release"` opens with the release link field ready to type in. */
export function ProjectSettingsDialog({ project, onClose, focus }: { project: Project; onClose: () => void; focus?: 'release' }) {
  const updateProject = useStore((s) => s.updateProject)
  const [title, setTitle] = useState(project.title)
  const [artist, setArtist] = useState(project.artist)
  const [type, setType] = useState<ProjectType>(project.type)
  const [year, setYear] = useState(project.year ? String(project.year) : '')
  const [releaseUrl, setReleaseUrl] = useState(project.releaseUrl ?? '')
  const [accent, setAccent] = useState(project.accent)
  const [artwork, setArtwork] = useState(project.artwork)
  const [uploading, setUploading] = useState(false)
  const [fetchingCover, setFetchingCover] = useState(false)
  const [artError, setArtError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const busy = uploading || fetchingCover
  const linkHasCover = isReleaseLink(releaseUrl)
  /** Bumped on every artwork change, so a slow cover lookup can't overwrite a newer pick. */
  const artTurn = useRef(0)

  const pick = async (file: File | undefined) => {
    if (!file) return
    const turn = ++artTurn.current
    setArtError(''); setFetchingCover(false); setUploading(true)
    try { const url = await uploadArtwork(file); if (turn === artTurn.current) setArtwork(url) }
    catch (e) { if (turn === artTurn.current) setArtError((e as Error).message) }
    finally { setUploading(false) }
  }

  const grabCover = async () => {
    const turn = ++artTurn.current
    setArtError(''); setFetchingCover(true)
    try { const url = await coverFromLink(releaseUrl); if (turn === artTurn.current) setArtwork(url) }
    catch (e) { if (turn === artTurn.current) setArtError((e as Error).message) }
    finally { if (turn === artTurn.current) setFetchingCover(false) }
  }

  // a newly pasted release link fills in the cover, but never replaces artwork you already have
  const autoCover = useRef(grabCover)
  autoCover.current = grabCover
  useEffect(() => {
    if (artwork || !linkHasCover || releaseUrl.trim() === (project.releaseUrl ?? '')) return
    const t = setTimeout(() => void autoCover.current(), 500)
    return () => clearTimeout(t)
  }, [releaseUrl])

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    updateProject(project.id, { title: title.trim(), artist: artist.trim(), type, accent, artwork, year: parseYear(year), releaseUrl: cleanUrl(releaseUrl) })
    onClose()
  }

  const input = 'field font-sans normal-case tracking-normal'
  const trap = useFocusTrap<HTMLFormElement>()
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={onClose}>
      <form ref={trap} role="dialog" aria-modal="true" aria-label="Project settings"
        onSubmit={save}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }}
        className="w-full max-w-md rounded-xl bg-[var(--panel)] border border-[var(--line)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Project settings</h2>
          <IconButton variant="ghost" label="Close" tipKey="Esc" onClick={onClose}><X size={16} strokeWidth={1.75} /></IconButton>
        </div>

        <label className="label flex flex-col gap-1.5">Title
          <input autoFocus={focus !== 'release'} className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="grid grid-cols-[1fr_5.5rem] gap-3">
          <label className="label flex flex-col gap-1.5">Artist
            <input className={input} value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Optional" />
          </label>
          <label className="label flex flex-col gap-1.5">Year
            <input className={`${input} tabular-nums`} inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} placeholder="Optional" />
          </label>
        </div>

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

        <label className="label flex flex-col gap-1.5">Release link
          <input autoFocus={focus === 'release'} className={input} inputMode="url" autoComplete="url" spellCheck={false} value={releaseUrl} onChange={(e) => setReleaseUrl(e.target.value)} placeholder="Spotify, Bandcamp… once it's out" />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="label">Color</span>
          <ColorPicker value={accent} onChange={setAccent} />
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
              {busy && <div className="absolute inset-0 grid place-items-center rounded-md bg-[var(--overlay)]"><span className="led led-progress animate-pulse" /></div>}
            </div>
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
                  className="h-8 px-3 rounded-md text-sm border border-[var(--line-2)] bg-[var(--panel-2)] hover:border-[var(--muted)] disabled:opacity-50">
                  {uploading ? 'Uploading…' : artwork ? 'Replace…' : 'Choose image…'}
                </button>
                {artwork && !busy && (
                  <button type="button" onClick={() => setArtwork(undefined)}
                    className="h-8 px-3 rounded-md text-sm text-[var(--muted)] hover:text-[var(--text)]">Remove</button>
                )}
              </div>
              {linkHasCover && !busy && (
                <button type="button" onClick={grabCover}
                  className="self-start py-1.5 -my-1.5 text-xs text-[var(--muted)] underline decoration-[var(--line-2)] underline-offset-2 hover:text-[var(--text)] hover:decoration-current">
                  Use cover from release link
                </button>
              )}
              <span role="status" className={`text-xs ${artError ? 'text-[var(--danger-text)]' : 'text-[var(--muted)]'}`}>
                {artError || (fetchingCover ? 'Getting the cover from the release link…' : 'Or drop an image here. JPEG, PNG or WebP.')}
              </span>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden
              onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md text-[var(--muted)] hover:text-[var(--text)]">Cancel</button>
          <button className="px-4 py-2 text-sm rounded-md bg-[var(--text)] text-[var(--bg)] font-medium disabled:opacity-40" disabled={!title.trim() || busy}>Save</button>
        </div>
      </form>
    </div>
  )
}

/** Empty means no link; a bare address gets https:// in front. */
function cleanUrl(v: string) {
  const t = v.trim()
  if (!t) return undefined
  return /^https?:\/\//i.test(t) ? t : `https://${t}`
}
