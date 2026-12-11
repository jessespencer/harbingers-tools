import { useRef, useState, type ReactNode } from 'react'
import { useMoments } from '../../hooks/useMoments'
import { usePhoneCells } from '../../hooks/usePhoneCells'
import { useTouchDragGuard } from '../../hooks/useSwallowTap'
import { stillNeeds, type PhoneView } from '../../phoneBoard'
import { stateOf } from '../../progress'
import { cellKey, type Project } from '../../types'
import { ProjectSettingsDialog } from '../ProjectSettingsDialog'
import { CellMenu } from './CellMenu'
import { NoteEditor } from './NoteEditor'
import { PhoneHeader } from './PhoneHeader'
import { PhonePartList } from './PhonePartList'
import { PhoneSongList } from './PhoneSongList'
import { PhoneSongSheet } from './PhoneSongSheet'
import { PhoneViewBar } from './PhoneViewBar'

const none = { current: null }

/**
 * The phone shell around any board view: one scroller with the compact header, then
 * the sticky view switch, then the view. Tracks when the switch has stuck, for its divider.
 */
export function PhoneShell({ header, bar, children, className = '' }: {
  header: ReactNode
  bar: (scrolled: boolean) => ReactNode
  children: ReactNode
  className?: string
}) {
  const [scrolled, setScrolled] = useState(false)
  const head = useRef<HTMLDivElement>(null)
  return (
    <div className={`h-full overflow-y-auto overscroll-y-contain flex flex-col ${className}`}
      onScroll={(e) => { const past = e.currentTarget.scrollTop >= (head.current?.offsetHeight ?? 0); if (past !== scrolled) setScrolled(past) }}>
      <div ref={head}>{header}</div>
      {bar(scrolled)}
      {children}
    </div>
  )
}

/**
 * The board on a phone, as lists: By song (tap a song for its sheet) or By part.
 * Cells change through the same store actions, lock guard and live region as the grid.
 */
export function PhoneBoard({ project, view, onView, filterCol, onClearFilter }: {
  project: Project
  view: Exclude<PhoneView, 'grid'>
  onView: (v: PhoneView) => void
  /** The grid's "songs still needing" filter, if one is on: By song shows only those songs. */
  filterCol: string | null
  onClearFilter: () => void
}) {
  const { done, glow, celebrate } = useMoments(project)
  const [settingsOpen, setSettingsOpen] = useState<boolean | 'release'>(false)
  const [sheetSong, setSheetSong] = useState<string | null>(null)
  const [partId, setPartId] = useState<string>(() => filterCol ?? project.columns[0]?.id ?? '')
  const cells = usePhoneCells(project)
  const root = useRef<HTMLDivElement>(null)
  // a hold that opened the cell menu: the lift isn't a tap on whatever is under the finger now
  useTouchDragGuard(root, none, none, cells.tap.until)

  const filter = project.columns.find((c) => c.id === filterCol)
  const songs = filter ? project.songs.filter((s) => stillNeeds(stateOf(project, s.id, filter.id))) : project.songs
  const open = sheetSong && project.songs.some((s) => s.id === sheetSong) ? sheetSong : null
  const closeSheet = () => {
    const id = open
    setSheetSong(null)
    // back to the row of the song the sheet ended on (prev / next may have moved it)
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-song-row="${id}"]`)?.focus({ preventScroll: false }))
  }
  const menu = cells.menu
  const menuCell = menu ? project.cells[cellKey(menu.songId, menu.columnId)] : undefined

  return (
    <div className="h-full">
      {/* the touch guard covers the rows, not the cell menu: a quick tap on the menu still counts */}
      <div ref={root} className="h-full">
      <PhoneShell
        header={<PhoneHeader project={project} done={done} celebrate={celebrate} onOpenSettings={setSettingsOpen} />}
        bar={(scrolled) => <PhoneViewBar view={view} onView={onView} scrolled={scrolled} />}>
        {view === 'song' && filter && (
          <div className="px-4 py-2 bg-[var(--led-amber)]/8 border-b border-[var(--led-amber)]/20 flex items-center gap-2.5 text-sm">
            <span className="led led-progress !size-2" />
            <span className="min-w-0"><span className="text-[var(--muted)]">Songs still needing</span> <b className="font-medium">{filter.name}</b> <span className="font-mono text-xs text-[var(--muted)]">({songs.length})</span></span>
            <button type="button" className="ml-auto h-11 px-2 -mr-2 label hover:!text-[var(--text)]" onClick={onClearFilter}>Clear</button>
          </div>
        )}
        <div id="main" role="main" tabIndex={-1} aria-label={project.title || 'Untitled project'} className="outline-none flex-1 px-3 pt-3 pb-8">
          {view === 'song'
            ? <PhoneSongList project={project} songs={songs} filtered={!!filter} glow={glow} onOpen={setSheetSong} />
            : <PhonePartList project={project} partId={partId} onPart={setPartId} cells={cells} />}
        </div>
      </PhoneShell>

      {open && <PhoneSongSheet project={project} songId={open} onSong={setSheetSong} onClose={closeSheet} cells={cells} />}
      </div>

      {settingsOpen && <ProjectSettingsDialog project={project} focus={settingsOpen === 'release' ? 'release' : undefined} onClose={() => setSettingsOpen(false)} />}

      {menu && (
        <CellMenu x={menu.x} y={menu.y} count={1}
          current={stateOf(project, menu.songId, menu.columnId)} hasNote={!!menuCell?.note}
          onSet={cells.menuSet} onNote={cells.menuNote} onClose={cells.closeMenu} />
      )}

      {cells.noteFor && (
        <NoteEditor
          title={`${project.songs.find((s) => s.id === cells.noteFor!.songId)?.title} · ${project.columns.find((c) => c.id === cells.noteFor!.columnId)?.name}`}
          initial={project.cells[cellKey(cells.noteFor.songId, cells.noteFor.columnId)]?.note ?? ''}
          onSave={cells.saveNote} onCancel={cells.cancelNote} />
      )}

      {/* what a tap or the cell menu just changed; the alternating space makes a repeat read again */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">{cells.edits.said.text}{cells.edits.said.n % 2 ? ' ' : ''}</div>
    </div>
  )
}
