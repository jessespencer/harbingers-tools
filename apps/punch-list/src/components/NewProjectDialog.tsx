import { useFocusTrap } from '../useFocusTrap'
import { Select } from './Select'
import { useState } from 'react'
import { useStore } from '../store'
import { TEMPLATES } from '../templates'
import { navigate } from '../App'
import type { ProjectType } from '../types'
import { parseYear } from '../progress'

import { ACCENTS, ColorPicker } from './ColorPicker'

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const createProject = useStore((s) => s.createProject)
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [type, setType] = useState<ProjectType>('ep')
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id)
  const [songs, setSongs] = useState('')
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [accent, setAccent] = useState(ACCENTS[Math.floor(Math.random() * ACCENTS.length)])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const id = createProject({
      title: title.trim(), artist: artist.trim(), type, templateId, accent, year: parseYear(year),
      // a single is one song, named after the project
      songTitles: type === 'single' ? [title.trim()] : songs.split('\n').map((s) => s.trim()).filter(Boolean),
    })
    navigate(`/p/${id}`)
  }

  const input = 'field'
  const trap = useFocusTrap<HTMLFormElement>()
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={onClose}>
      <form ref={trap} role="dialog" aria-modal="true" aria-label="New project"
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="w-full max-w-lg rounded-xl bg-[var(--panel)] border border-[var(--line)] p-6 flex flex-col gap-4"
      >
        <h2 className="text-lg font-semibold">New project</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 grid grid-cols-[1fr_5.5rem] gap-3">
          <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Title
            <input autoFocus className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={type === 'single' ? 'Single title' : type === 'ep' ? 'EP title' : 'Album title'} />
          </label>
          <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Year
            <input className={`${input} tabular-nums`} inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} placeholder="Optional" />
          </label>
          </div>
          <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Artist
            <input className={input} value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Optional" />
          </label>
          <label className="text-xs text-[var(--muted)] flex flex-col gap-1">Type
            <Select className={input} value={type} onChange={(e) => setType(e.target.value as ProjectType)}>
              <option value="single">Single</option><option value="ep">EP</option><option value="album">Album</option>
            </Select>
          </label>
          <label className="col-span-2 text-xs text-[var(--muted)] flex flex-col gap-1">Template
            <Select className={input} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.columns.length} columns)</option>)}
            </Select>
          </label>
          {type === 'single' ? (
            // what's typed in the list is kept, in case you switch back to EP or album
            <div className="col-span-2 text-xs text-[var(--muted)] flex flex-col gap-1">Song
              <p className="rounded-md border border-dashed border-[var(--line-2)] px-3 py-2.5 text-sm text-[var(--muted)]">
                One song, named after the single{title.trim() && <>: <span className="text-[var(--text)]">{title.trim()}</span></>}
              </p>
            </div>
          ) : (
            <label className="col-span-2 text-xs text-[var(--muted)] flex flex-col gap-1">Songs, one per line
              <textarea className={`${input} h-28 resize-none`} value={songs} onChange={(e) => setSongs(e.target.value)} />
            </label>
          )}
          <div className="col-span-2 flex items-center gap-2">
            <span className="text-xs text-[var(--muted)] mr-1">Color</span>
            <ColorPicker value={accent} onChange={setAccent} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md text-[var(--muted)] hover:text-[var(--text)]">Cancel</button>
          <button className="px-4 py-2 text-sm rounded-md bg-[var(--text)] text-[var(--bg)] font-medium disabled:opacity-40" disabled={!title.trim()}>Create</button>
        </div>
      </form>
    </div>
  )
}
