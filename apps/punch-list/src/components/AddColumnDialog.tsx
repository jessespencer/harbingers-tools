import { Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { phasesOf } from '../progress'
import { useStore } from '../store'
import type { ColumnKind, Project } from '../types'
import { IconButton } from './IconButton'
import { Select } from './Select'
import { useFocusTrap } from '../useFocusTrap'

const NEW = '__new__'
const EXAMPLE: Record<string, string> = { part: 'Banjo', edit: 'Tune', mix: 'Stems', master: 'Vinyl master' }

/**
 * Add columns to a project: into one of its sections (Tracking by default),
 * or into a new section of its own, placed after any existing one.
 */
export function AddColumnDialog({ project, initial = 'part', onClose }: { project: Project; initial?: ColumnKind; onClose: () => void }) {
  const addColumn = useStore((s) => s.addColumn)
  const addSection = useStore((s) => s.addSection)
  const phases = phasesOf(project)
  const [section, setSection] = useState<string>(initial)
  const [sectionName, setSectionName] = useState('')
  const [after, setAfter] = useState<ColumnKind>(phases[phases.length - 1].kind)
  const [names, setNames] = useState([''])
  const rows = useRef<(HTMLInputElement | null)[]>([])
  const trap = useFocusTrap<HTMLFormElement>()
  const nameRef = useRef<HTMLInputElement>(null)
  // start in the first column's name (or the section name, for a new section)
  useEffect(() => { requestAnimationFrame(() => rows.current[0]?.focus()) }, [])

  const isNew = section === NEW
  const filled = names.map((n) => n.trim()).filter(Boolean)
  const ready = filled.length > 0 && (!isNew || sectionName.trim().length > 0)
  const example = isNew ? 'Test pressing' : EXAMPLE[section] ?? 'Column name'

  const setName = (i: number, v: string) => setNames((ns) => ns.map((n, j) => (j === i ? v : n)))
  const addRow = () => {
    setNames((ns) => [...ns, ''])
    requestAnimationFrame(() => rows.current[names.length]?.focus())
  }
  const removeRow = (i: number) => {
    setNames((ns) => ns.filter((_, j) => j !== i))
    requestAnimationFrame(() => rows.current[Math.max(0, i - 1)]?.focus())
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready) return
    if (isNew) addSection(project.id, sectionName.trim(), after, filled)
    else filled.forEach((n) => addColumn(project.id, n, section))
    onClose()
  }

  const label = 'text-xs text-[var(--muted)] flex flex-col gap-1'
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={onClose}>
      <form ref={trap} role="dialog" aria-modal="true" aria-labelledby="add-col-title"
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}
        className="toast-pop w-full max-w-md rounded-xl bg-[var(--panel)] border border-[var(--line)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-4">
        <h2 id="add-col-title" className="text-lg font-semibold">{isNew ? 'New section' : 'Add column'}</h2>

        <label className={label}>Section
          <Select className="field" value={section} onChange={(e) => {
            setSection(e.target.value)
            if (e.target.value === NEW) requestAnimationFrame(() => nameRef.current?.focus())
          }}>
            {phases.map((ph) => <option key={ph.kind} value={ph.kind}>{ph.name}</option>)}
            <option value={NEW}>New section…</option>
          </Select>
        </label>

        {isNew && (
          <div className="grid grid-cols-[1fr_9rem] gap-3">
            <label className={label}>Section name
              <input ref={nameRef} className="field" value={sectionName} onChange={(e) => setSectionName(e.target.value)} placeholder="e.g. Vinyl" />
            </label>
            <label className={label}>Goes after
              <Select className="field" value={after} onChange={(e) => setAfter(e.target.value)}>
                {phases.map((ph) => <option key={ph.kind} value={ph.kind}>{ph.name}</option>)}
              </Select>
            </label>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <span id="add-col-names" className="text-xs text-[var(--muted)]">{names.length > 1 ? 'Columns' : 'Column'}</span>
          <div className="flex flex-col gap-2" role="group" aria-labelledby="add-col-names">
            {names.map((n, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <input ref={(el) => { rows.current[i] = el }} className="field flex-1 min-w-0"
                  aria-label={`Column ${i + 1} name`} value={n} onChange={(e) => setName(i, e.target.value)}
                  placeholder={i === 0 ? `e.g. ${example}` : 'Another column'} />
                {names.length > 1 && (
                  <IconButton variant="ghost" label={`Remove column ${i + 1}`} tip="Remove" onClick={() => removeRow(i)}>
                    <X size={14} strokeWidth={2} />
                  </IconButton>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={addRow}
            className="self-start mt-1 -ml-2 px-2 py-1 rounded-md flex items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]">
            <Plus size={14} strokeWidth={2} aria-hidden />Add another column
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]">Cancel</button>
          <button className="px-4 py-2 text-sm rounded-md bg-[var(--text)] text-[var(--bg)] font-medium disabled:opacity-40 disabled:cursor-not-allowed" disabled={!ready}>
            {isNew ? 'Add section' : filled.length > 1 ? `Add ${filled.length} columns` : 'Add column'}
          </button>
        </div>
      </form>
    </div>
  )
}
