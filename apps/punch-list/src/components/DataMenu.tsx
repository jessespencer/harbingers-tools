import { Ellipsis } from 'lucide-react'
import { Menu, MenuItem } from './Menu'
import { useRef } from 'react'
import { useStore } from '../store'
import { readBackupFile } from '../data'
import { exportBackup } from '../backup'
import { ask, tell } from './Dialog'
import { MenuDivider } from './Menu'
import { SYNC_ON } from '../sync'
import { hasExamples } from '../seed'
import { setExamples } from './examples'
import { openWelcome } from './LocalNotice'

/** "···" menu on the dashboard: backups, plus (browser-only build) the example projects toggle and a clear-all. */
export function DataMenu() {
  const fileRef = useRef<HTMLInputElement>(null)
  const replaceData = useStore((s) => s.replaceData)

  const exportNow = () => {
    exportBackup()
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

  const showingExamples = useStore((s) => hasExamples(s.projects))
  const hasProjects = useStore((s) => s.projects.length > 0)

  const clearAll = async () => {
    const { projects, settings } = useStore.getState()
    if (!projects.length) return
    const ok = await ask({
      title: `Delete all ${projects.length} project${projects.length === 1 ? '' : 's'}?`,
      body: 'You’ll start with an empty Punch List. This can’t be undone, so export first if you want to keep anything.',
      confirmLabel: 'Delete all', danger: true,
    })
    if (ok) replaceData({ projects: [], inProgressWeight: settings.inProgressWeight })
  }

  return (
    <div className="relative">
      <Menu label="Backup" icon={<Ellipsis size={16} strokeWidth={1.75} />} width="w-56">
        {(close) => <>
          <MenuItem onClick={() => { close(); exportNow() }}>Export backup (.json)</MenuItem>
          <MenuItem onClick={() => { close(); fileRef.current?.click() }}>Import backup…</MenuItem>
          {!SYNC_ON && <>
            <MenuDivider />
            <MenuItem onClick={() => { close(); openWelcome() }}>How Punch List works</MenuItem>
            <MenuItem onClick={() => { close(); setExamples(!showingExamples) }}>
              {showingExamples ? 'Hide example projects' : 'Show example projects'}
            </MenuItem>
            {hasProjects && <MenuItem danger onClick={() => { close(); clearAll() }}>Delete all projects…</MenuItem>}
          </>}
        </>}
      </Menu>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
    </div>
  )
}
