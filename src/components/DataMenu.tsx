import { Ellipsis } from 'lucide-react'
import { Menu, MenuItem } from './Menu'
import { useRef } from 'react'
import { useStore, selectData } from '../store'
import { downloadBackup, readBackupFile } from '../data'
import { ask, tell } from './Dialog'

/** "···" menu on the dashboard: export and import a JSON backup. */
export function DataMenu() {
  const fileRef = useRef<HTMLInputElement>(null)
  const replaceData = useStore((s) => s.replaceData)

  const exportNow = () => {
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

  return (
    <div className="relative">
      <Menu label="Backup" icon={<Ellipsis size={16} strokeWidth={1.75} />} width="w-56">
        {(close) => <>
          <MenuItem onClick={() => { close(); exportNow() }}>Export backup (.json)</MenuItem>
          <MenuItem onClick={() => { close(); fileRef.current?.click() }}>Import backup…</MenuItem>
        </>}
      </Menu>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
    </div>
  )
}
