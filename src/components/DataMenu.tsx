import { Ellipsis } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore, selectData } from '../store'
import { downloadBackup, readBackupFile } from '../data'
import { ask, tell } from './Dialog'

/** "···" menu on the dashboard: export and import a JSON backup. */
export function DataMenu() {
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const replaceData = useStore((s) => s.replaceData)

  const exportNow = () => {
    setOpen(false)
    downloadBackup(selectData(useStore.getState()))
  }

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be picked again
    if (!file) return
    const res = await readBackupFile(file)
    if (!res.ok) { await tell({ title: `Couldn’t import ${file.name}`, body: res.reason }); return }
    const current = useStore.getState().projects.length
    const incoming = res.data.projects.length
    const when = res.exportedAt ? ` ${new Date(res.exportedAt).toLocaleString()}` : ''
    const ok = await ask({
      title: `Replace ${current} project${current === 1 ? '' : 's'} with the ${incoming} in this backup?`,
      body: `The backup was exported${when}. Everything currently in Punch List will be overwritten, so export first if you want to keep it.`,
      confirmLabel: 'Replace',
      danger: true,
    })
    if (ok) replaceData(res.data)
  }

  const item = 'w-full text-left px-2.5 py-2 rounded-md text-[13.5px] text-[var(--text)]/85 hover:bg-[var(--hover-2)]'
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} data-tip="Backup" aria-label="Backup"
        className={`h-8 w-8 grid place-items-center rounded-md border text-[var(--muted)] hover:text-[var(--text)] ${open ? 'border-[var(--line-2)] bg-[var(--panel-2)]' : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--line-2)]'}`}>
        <Ellipsis size={16} strokeWidth={1.75} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onMouseDown={() => setOpen(false)} />
          <div className="absolute right-0 top-10 z-50 w-56 rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5">
            <button className={item} onClick={exportNow}>Export backup (.json)</button>
            <button className={item} onClick={() => { setOpen(false); fileRef.current?.click() }}>Import backup…</button>
          </div>
        </>
      )}
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
    </div>
  )
}
