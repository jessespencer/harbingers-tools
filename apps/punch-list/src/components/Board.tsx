import { Check, Lock, Plus } from 'lucide-react'
import { memo, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { cellLabel } from '../a11y'
import { useBoardCursor } from '../hooks/useBoardCursor'
import { useBoardKeys } from '../hooks/useBoardKeys'
import { useCellEdits } from '../hooks/useCellEdits'
import { useCellPointer } from '../hooks/useCellPointer'
import { useColumnDrag } from '../hooks/useColumnDrag'
import { useMoments } from '../hooks/useMoments'
import { useNarrow, usePhone } from '../hooks/useNarrow'
import { useSongDrag } from '../hooks/useSongDrag'
import { useSwallowTap, useTouchDragGuard } from '../hooks/useSwallowTap'
import { readPhoneView, writePhoneView, type PhoneView } from '../phoneBoard'
import { phaseIndex, phasesOf, pct, readyToMix, songDone, songStage, songTally, stateOf } from '../progress'
import { useStore } from '../store'
import { cellKey, type CellState, type Column, type Project } from '../types'
import { AddColumnDialog } from './AddColumnDialog'
import { BoardFooter } from './board/BoardFooter'
import { BoardHeader } from './board/BoardHeader'
import { CellMenu } from './board/CellMenu'
import { ColumnHeader } from './board/ColumnHeader'
import { InlineInput } from './board/InlineInput'
import { NoteEditor } from './board/NoteEditor'
import { PhoneBoard, PhoneShell } from './board/PhoneBoard'
import { PhoneHeader } from './board/PhoneHeader'
import { PhoneViewBar } from './board/PhoneViewBar'
import { CellView } from './CellView'
import { Meter } from './ProgressBar'
import { ProjectSettingsDialog } from './ProjectSettingsDialog'
import { SongDrawer } from './SongDrawer'
import { confirmDelete } from './Toasts'

// memo: the app re-renders on every store change (theme, other projects); the board only needs its own project
export const Board = memo(function Board({ project }: { project: Project }) {
  // the grid's "songs still needing" filter lives here, so it carries across the phone's views
  const [filterCol, setFilterCol] = useState<string | null>(null)
  // below 640px the board is lists (By song / By part), or the grid if that was picked
  const phone = usePhone()
  const [view, setView] = useState<PhoneView>(readPhoneView)
  const pick = (v: PhoneView) => { setView(v); writePhoneView(v) }
  if (phone && view !== 'grid') return <PhoneBoard project={project} view={view} onView={pick} filterCol={filterCol} onClearFilter={() => setFilterCol(null)} />
  return <GridBoard project={project} filterCol={filterCol} setFilterCol={setFilterCol} phone={phone ? { view, onView: pick } : null} />
})

/** The board as a grid: songs down the side, parts across the top. On a phone it sits under the phone header and view switch. */
function GridBoard({ project, filterCol, setFilterCol, phone }: {
  project: Project
  filterCol: string | null
  setFilterCol: React.Dispatch<React.SetStateAction<string | null>>
  phone: { view: PhoneView; onView: (v: PhoneView) => void } | null
}) {
  const whiteboard = useStore((s) => s.settings.boardStyle === 'whiteboard')
  const w = useStore((s) => s.settings.inProgressWeight)
  const { setNote, addSong, renameColumn, deleteColumn, moveColumn } = useStore(useShallow((s) => ({
    setNote: s.setNote, addSong: s.addSong, renameColumn: s.renameColumn, deleteColumn: s.deleteColumn, moveColumn: s.moveColumn,
  })))

  const [noteFor, setNoteFor] = useState<{ songId: string; columnId: string } | null>(null)
  const [settingsOpen, setSettingsOpen] = useState<boolean | 'release'>(false)
  // right-click menu on a cell: set state (incl. N/A) or add a note
  const [cellMenu, setCellMenu] = useState<{ x: number; y: number; songId: string; columnId: string } | null>(null)
  const [drawerSong, setDrawerSong] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [adding, setAdding] = useState<'song' | null>(null)
  const [addingColumn, setAddingColumn] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const tableRef = useRef<HTMLDivElement>(null)

  const cols = project.columns
  const songs = useMemo(
    () => (filterCol ? project.songs.filter((s) => { const st = stateOf(project, s.id, filterCol); return st !== 'done' && st !== 'na' }) : project.songs),
    [project, filterCol],
  )

  const { done, glow, celebrate } = useMoments(project)
  const nav = useBoardCursor(songs.length, cols.length, tableRef)
  const { cursor, setCursor, anchor, setAnchor, kbd, setKbd, inRange } = nav
  const edits = useCellEdits(project, songs, cols, nav.range)

  const menuSet = (state: CellState) => {
    edits.setSelection(state)
    setCellMenu(null)
  }
  const menuNote = () => {
    if (cellMenu) setNoteFor({ songId: cellMenu.songId, columnId: cellMenu.columnId })
    setCellMenu(null)
  }

  useBoardKeys({
    project, songs, cols, nav, edits,
    blocked: !!(noteFor || adding || addingColumn || settingsOpen),
    menu: cellMenu ? { set: menuSet, note: menuNote, close: () => setCellMenu(null) } : null,
    ui: { drawerSong, setDrawerSong, filterCol, setFilterCol, showHelp, setShowHelp, setNoteFor },
  })

  const tap = useSwallowTap()
  const { hovering, setHovering, onCellDown, onCellEnter, onCellUp, menuHandlers } = useCellPointer({
    project, songs, cols, nav, unlockedOnly: edits.unlockedOnly, swallowUntil: tap.until, swallowTap: tap.swallow, onMenu: setCellMenu,
  })
  const showHot = kbd || hovering
  const { dragSongId, dropAt, pressSong, songPress, suppressClick } = useSongDrag(project.id, tap.swallow)
  const { dragColId, colDrop, pressColumn, colPress, suppressColClick } = useColumnDrag(project.id, tableRef, tap.swallow)
  useTouchDragGuard(tableRef, songPress, colPress, tap.until)

  const narrow = useNarrow()
  // compact rail: just the % (no meter) when the panel is open or the screen is narrow
  const compactRail = !!drawerSong || narrow
  // columns are kept in section order; each section with columns gets a label
  const groups = phasesOf(project).map((ph) => ({ ph, start: cols.findIndex((c) => c.kind === ph.kind), count: cols.filter((c) => c.kind === ph.kind).length })).filter((g) => g.count)
  const startsGroup = (i: number) => groups.some((g, gi) => gi > 0 && g.start === i)
  const filterName = cols.find((c) => c.id === filterCol)?.name

  // grid: [song][meter][tracking...][edit...][mix...][master...][add]; a rule starts each section after the first
  // each column is at least as wide as the longest word in its label (mono 11.5px ≈ 7.9px/char + padding)
  const cellW = (c: Column) => {
    if (whiteboard) return 'minmax(58px, 1fr)'
    const longest = Math.max(0, ...c.name.split(/\s+/).map((w) => w.length))
    return `minmax(${Math.max(58, Math.ceil(longest * 7.9 + 14))}px, 1fr)`
  }
  const progW = compactRail ? 60 : 168
  const colTracks = cols.map(cellW).join(' ')
  const gridTemplate = whiteboard
    ? `${narrow ? 'minmax(150px, 190px)' : 'minmax(220px, 320px)'} 132px ${colTracks} 40px`
    : `${narrow ? 'minmax(150px, 190px)' : 'minmax(220px, 320px)'} ${progW}px ${colTracks} 48px`
  // grid column (1-based) for column index i
  const gc = (i: number) => 3 + i

  const lineCls = whiteboard ? 'border-t-2 wb-line' : 'border-t border-[var(--line)]'
  // one + for every section: top right of the header
  const addColumnButton = (
    <button data-tip="Add column or section" aria-label="Add column" onClick={() => setAddingColumn(true)}
      className={`size-6 rounded font-mono ${whiteboard ? 'text-[var(--wb-ink)]/65 hover:bg-[var(--wb-ink)]/10' : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]'} grid place-items-center`}><Plus size={14} strokeWidth={1.75} /></button>
  )
  // the line down the left of each section after the first, so sections read as blocks
  const rule = (i: number) => (startsGroup(i) ? (whiteboard ? 'border-l-2 wb-line' : 'border-l border-[var(--line)]') : '')

  const footer = <BoardFooter showHelp={showHelp} onToggleHelp={() => setShowHelp((v) => !v)} onCloseHelp={() => setShowHelp(false)} />
  const content = (
    <>
      {filterName && (
        <div className="px-4 md:px-8 py-2.5 bg-[var(--led-amber)]/8 border-b border-[var(--led-amber)]/20 flex items-center gap-3 text-sm">
          <span className="led led-progress !size-2" />
          <span className="text-[var(--muted)]">Songs still needing</span> <b className="font-medium">{filterName}</b>
          <span className="font-mono text-xs text-[var(--muted)]">({songs.length})</span>
          <button className="label ml-2 hover:!text-[var(--text)]" onClick={() => setFilterCol(null)}>Clear <kbd>Esc</kbd></button>
        </div>
      )}

      {/* ---------- board ---------- */}
      <div id="main" role="main" tabIndex={-1} className={phone ? 'outline-none shrink-0 overflow-x-auto overflow-y-hidden px-3 py-4' : 'outline-none flex-1 min-h-0 overflow-auto px-3 md:px-8 py-4 md:py-6'}>
        <div ref={tableRef} onMouseLeave={() => setHovering(false)} className={`relative inline-block min-w-fit ${whiteboard ? 'whiteboard block w-full rounded-lg p-5 shadow-[var(--wb-shadow)] border-[10px] border-[var(--wb-frame)]' : 'panel rounded-xl block w-full ![background:var(--panel)]'}`}>
          {/* where a dragged column will land: a line down the whole table */}
          {colDrop && (
            <span className="absolute top-2 bottom-2 w-[2px] -ml-px z-[6] pointer-events-none rounded-full"
              style={{ left: colDrop.x, background: whiteboard ? 'var(--wb-blue)' : project.accent || 'var(--text)', boxShadow: whiteboard || !project.accent ? undefined : `0 0 8px ${project.accent}` }} />
          )}
          {/* section labels */}
          {!whiteboard && (
            <div className="grid border-b border-[var(--line)]" style={{ gridTemplateColumns: gridTemplate }}>
              <div className="sticky -left-3 md:-left-8 z-[5] bg-[var(--rail)] border-r border-[var(--line)] rounded-tl-xl grid items-center py-3" style={{ gridColumn: '1 / span 2', gridTemplateColumns: `1fr ${progW}px` }}>
                <div className="label px-3 md:px-5">Song</div>
                <div className="label pl-1">{compactRail ? '%' : 'Progress'}</div>
              </div>
              <div style={{ gridColumn: gc(cols.length - 1) + 1, gridRow: 1 }} className="flex items-center justify-center py-3"><span className="-my-2 flex">{addColumnButton}</span></div>
              {groups.map((g) => (
                <div key={g.ph.kind} className={`py-3 px-2 flex items-center justify-center ${rule(g.start)}`} style={{ gridColumn: `${gc(g.start)} / span ${g.count}`, gridRow: 1 }}>
                  <div className="label !text-[9.5px] text-center whitespace-nowrap">{g.ph.name}</div>
                </div>
              ))}
            </div>
          )}

          {/* the board for assistive tech: an ARIA grid. Each row is already its own CSS grid, so
              role="row" sits on it directly and its cells stay direct children (no wrappers).
              The section labels above and the add-song row below stay outside it. */}
          <div role="grid" aria-label={project.title || 'Untitled project'} aria-multiselectable="true">
          {/* column headers */}
          <div role="row" className="grid" style={{ gridTemplateColumns: gridTemplate }}>
            <div role="columnheader" style={{ gridColumn: '1 / span 2' }} className={whiteboard ? 'font-marker text-[var(--wb-ink)]/65 px-3 flex items-end pb-2' : 'sticky -left-3 md:-left-8 z-[5] bg-[var(--rail)] border-r border-[var(--line)]'}>{whiteboard ? 'SONG' : <span className="sr-only">Song</span>}</div>
            {cols.map((c, i) => (
              <div key={c.id} role="columnheader" aria-label={c.name} style={{ gridColumn: gc(i) }} data-col-head={c.id} data-col-kind={c.kind}
                className={`no-callout ${rule(i)} ${dragColId === c.id ? 'opacity-40' : ''}`}
                onPointerDown={(e) => { if (e.button === 0 && renaming !== c.id && !(e.target as HTMLElement).closest('[data-col-tools]')) pressColumn(e, c.id) }}>
                <ColumnHeader col={c} whiteboard={whiteboard} active={filterCol === c.id} hot={showHot && cursor.c === i}
                  renaming={renaming === c.id}
                  canLeft={cols[i - 1]?.kind === c.kind} canRight={cols[i + 1]?.kind === c.kind}
                  onFilter={() => {
                    if (suppressColClick.current) { suppressColClick.current = false; return }
                    setFilterCol((f) => (f === c.id ? null : c.id)); setAnchor(null)
                  }}
                  onRename={(name) => { if (name.trim()) renameColumn(project.id, c.id, name.trim()); setRenaming(null) }}
                  onStartRename={() => setRenaming(c.id)}
                  onMove={(d) => moveColumn(project.id, c.id, d)}
                  onDelete={() => confirmDelete({
                    projectId: project.id, title: `Delete the “${c.name}” column?`, done: `Deleted the “${c.name}” column`,
                    body: `Its marks and notes on every song go with it.`,
                  }, () => deleteColumn(project.id, c.id))} />
              </div>
            ))}
            {whiteboard && <div role="columnheader" style={{ gridColumn: gc(cols.length - 1) + 1, gridRow: 1 }} className="flex items-start justify-center pt-1">{addColumnButton}</div>}
          </div>

          {/* rows */}
          {songs.map((s, r) => {
            const t = songTally(project, s, w)
            const finished = songDone(project, s)
            const ready = readyToMix(project, s)
            const stage = songStage(project, s)
            const open = drawerSong === s.id
            const hotRow = (showHot && cursor.r === r) || open
            return (
              <div key={s.id} role="row" aria-label={s.title}
                className={`grid relative ${dragSongId === s.id ? 'opacity-40' : ''} ${lineCls} ${glow.has(s.id) ? 'row-glow' : ''} ${!whiteboard && hotRow ? 'bg-[var(--hover)]' : ''}`}
                style={{ gridTemplateColumns: gridTemplate, height: whiteboard ? 52 : 58 }}
                data-song-row={s.id}>
                {dropAt?.id === s.id && dragSongId !== s.id && (
                  <span aria-hidden className={`absolute inset-x-0 h-[2px] z-[6] pointer-events-none ${dropAt.after ? '-bottom-px' : '-top-px'}`}
                    style={{ background: whiteboard ? 'var(--wb-blue)' : project.accent || 'var(--text)', boxShadow: whiteboard || !project.accent ? undefined : `0 0 8px ${project.accent}` }} />
                )}
                {/* row header: number, title, progress. Click to open the song panel.
                    The rowheader wrapper takes the grid placement and the sticky rail; the button fills it */}
                <div role="rowheader" style={{ gridColumn: '1 / span 2' }} className={`grid grid-cols-[minmax(0,1fr)] min-w-0 ${whiteboard ? '' : 'sticky -left-3 md:-left-8 z-[5]'}`}>
                <button onClick={() => {
                    if (suppressClick.current) { suppressClick.current = false; return }
                    setDrawerSong((cur) => (cur === s.id ? null : s.id))
                  }}
                  onPointerDown={(e) => pressSong(e, s.id)}
                  data-tip="Click: open song · Drag: reorder · ⌥↑/↓: move"
                  aria-label={`${s.title}${finished ? ', done' : ready ? ', ready to mix' : ''}, ${pct(t.percent)}${s.locked ? ', locked' : ''}`}
                  aria-expanded={open}
                  className={`no-callout group/rh relative grid items-center text-left min-w-0 select-none transition-colors ${whiteboard ? 'font-marker text-[19px] uppercase tracking-wide' : `border-r border-[var(--line)] ${open ? 'bg-[var(--rail-hi)]' : 'bg-[var(--rail)] hover:bg-[var(--rail-hi)]'}`}`}
                  style={{ gridTemplateColumns: whiteboard ? '1fr 132px' : `1fr ${progW}px` }}>
                  {!whiteboard && open && <span className="absolute left-0 inset-y-2 w-[3px] rounded-r" style={{ background: project.accent || 'var(--text)', boxShadow: project.accent ? `0 0 8px ${project.accent}` : undefined }} />}
                  <span className="px-3 md:px-5 flex items-center gap-2 md:gap-3 min-w-0">
                    {!whiteboard && (
                      <span className="relative font-mono text-[12px] text-[var(--muted)] tabular-nums w-6 shrink-0 cursor-grab active:cursor-grabbing">
                        <span className="group-hover/rh:opacity-0">{String(r + 1).padStart(2, '0')}</span>
                        <span aria-hidden className="absolute inset-0 grid place-items-center text-[var(--muted)] opacity-0 group-hover/rh:opacity-100 text-[14px] leading-none">⠿</span>
                      </span>
                    )}
                    <span data-tip-overflow className={`truncate ${whiteboard ? (hotRow ? 'text-[var(--wb-blue)]' : '') : `text-[15px] md:text-[16px] font-medium ${hotRow || open ? 'text-[var(--text)]' : 'text-[var(--text)]/85'}`}`}>{s.title}</span>
                    {finished && <span data-tip="Mixed and mastered" className="shrink-0 text-[var(--ok-text)]"><Check size={14} strokeWidth={2.5} aria-label="Done" /></span>}
                    {s.locked && <span data-tip="Locked" data-tip-key="L" className="opacity-60 shrink-0"><Lock size={12} strokeWidth={2} /></span>}
                    {!whiteboard && <span className={`ml-auto shrink-0 text-[var(--muted)] transition-opacity ${open ? 'opacity-100' : 'opacity-0 group-hover/rh:opacity-100'}`}>›</span>}
                  </span>
                  <span className="flex items-center gap-2.5 pr-2 md:pr-3">
                    {whiteboard ? (
                      <span className="font-marker text-sm ml-auto">{pct(t.percent)}</span>
                    ) : (
                      <>
                        {!compactRail && <span className="flex-1"><Meter t={t} segments={10} height={8} gap={2} /></span>}
                        <span className={`font-mono text-[14px] tabular-nums w-11 ml-auto text-right ${t.percent >= 1 ? 'text-[var(--ok-text)]' : 'text-[var(--muted)]'}`}>{pct(t.percent)}</span>
                      </>
                    )}
                  </span>
                </button>
                </div>
                {cols.map((c, ci) => {
                  const cell = project.cells[cellKey(s.id, c.id)]
                  const hotCol = showHot && cursor.c === ci
                  // a later phase waits, dimmed, until the one before is done (still clickable)
                  const waiting = phaseIndex(project, c.kind) > stage && (cell?.state ?? 'next') === 'next'
                  const isCursor = cursor.r === r && cursor.c === ci
                  return (
                    <div key={c.id} style={{ gridColumn: gc(ci) }}
                      role="gridcell" data-cell={`${r}:${ci}`} tabIndex={isCursor ? 0 : -1}
                      aria-label={cellLabel(s, c, cell, { waiting })} aria-selected={!!anchor && inRange(r, ci)}
                      // Tab into the board lands here: show the cursor box, which is the focus ring for cells
                      onFocus={() => { setKbd(true); if (!isCursor) setCursor({ r, c: ci }) }}
                      className={`no-callout ${s.locked ? 'cursor-not-allowed' : 'cursor-pointer'} ${whiteboard ? (startsGroup(ci) ? 'border-l-2 wb-line' : 'border-l wb-line') : `${rule(ci)} ${hotCol ? 'bg-[var(--hover)]' : ''}`} ${dragColId === c.id ? 'opacity-40' : waiting ? '[&>*]:opacity-35' : ''}`}
                      onMouseDown={(e) => onCellDown(e, r, ci)} onMouseEnter={(e) => onCellEnter(e, r, ci)} onMouseUp={onCellUp}
                      {...menuHandlers(r, ci)}>
                      <CellView state={cell?.state ?? 'next'} note={cell?.note} whiteboard={whiteboard}
                        cursor={kbd && isCursor} selected={!!anchor && inRange(r, ci)} />
                    </div>
                  )
                })}
                {(ready || finished) && !whiteboard && (
                  <div aria-hidden style={{ gridColumn: gc(cols.length - 1) + 1 }} className="grid place-items-center" data-tip={finished ? 'Mixed and mastered' : 'Tracked and edited: ready to mix'}>
                    <span className={`font-mono text-[9px] tracking-wider ${finished ? 'font-semibold text-[var(--ok-text)]' : 'text-[var(--ok-text)]'}`}>{finished ? 'DONE' : 'RDY'}</span>
                  </div>
                )}
              </div>
            )
          })}
          </div>

          {/* add song */}
          {/* empty states: nothing left for this filter, or no songs yet */}
          {filterCol && songs.length === 0 && (
            <div className={`${lineCls} px-6 py-10 flex flex-col items-center gap-2 text-center`}>
              <span className="led led-done" />
              <div className="text-sm font-medium">No songs still need {filterName}</div>
              <button onClick={() => setFilterCol(null)} className="label hover:!text-[var(--text)]">Clear filter <kbd>Esc</kbd></button>
            </div>
          )}
          {!filterCol && project.songs.length === 0 && adding !== 'song' && (
            <div className={`${lineCls} px-6 py-10 text-center text-sm text-[var(--muted)]`}>No songs yet. Add the first one below.</div>
          )}
          {!filterCol && (
            <div className={`${lineCls} px-4 py-2.5`}>
              {adding === 'song' ? (
                <div className="max-w-sm"><InlineInput placeholder="Song title · Enter to add · Esc to stop" keepOpen
                  onSubmit={(v) => v && addSong(project.id, v)} onCancel={() => setAdding(null)} /></div>
              ) : (
                <button onClick={() => setAdding('song')} className={whiteboard ? 'font-marker text-sm text-[var(--wb-ink)]/65 hover:text-[var(--wb-ink)]' : 'label hover:!text-[var(--text)]'}>+ Add song</button>
              )}
            </div>
          )}
        </div>

      </div>

      {/* ---------- legend strip ---------- */}
      {phone ? <div className="mt-auto">{footer}</div> : footer}
    </>
  )

  return (
    <div className="h-full flex">
    {phone ? (
      <PhoneShell className="flex-1 min-w-0"
        header={<PhoneHeader project={project} done={done} celebrate={celebrate} onOpenSettings={setSettingsOpen} />}
        bar={(scrolled) => <PhoneViewBar view="grid" onView={phone.onView} scrolled={scrolled} />}>
        {content}
      </PhoneShell>
    ) : (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* ---------- top bar ---------- */}
      <BoardHeader project={project} done={done} celebrate={celebrate} onOpenSettings={setSettingsOpen} />

      {content}
    </div>
    )}

      {addingColumn && <AddColumnDialog project={project} onClose={() => setAddingColumn(false)} />}

      {settingsOpen && <ProjectSettingsDialog project={project} focus={settingsOpen === 'release' ? 'release' : undefined} onClose={() => setSettingsOpen(false)} />}

      {cellMenu && (
        <CellMenu
          x={cellMenu.x} y={cellMenu.y}
          count={edits.targets().length}
          current={stateOf(project, cellMenu.songId, cellMenu.columnId)}
          hasNote={!!project.cells[cellKey(cellMenu.songId, cellMenu.columnId)]?.note}
          onSet={menuSet} onNote={menuNote} onClose={() => setCellMenu(null)} />
      )}

      {noteFor && (
        <NoteEditor
          title={`${project.songs.find((s) => s.id === noteFor.songId)?.title} · ${cols.find((c) => c.id === noteFor.columnId)?.name}`}
          initial={project.cells[cellKey(noteFor.songId, noteFor.columnId)]?.note ?? ''}
          onSave={(v) => { setNote(project.id, noteFor.songId, noteFor.columnId, v); setNoteFor(null) }}
          onCancel={() => setNoteFor(null)} />
      )}

      {drawerSong && <SongDrawer project={project} songId={drawerSong} onClose={() => setDrawerSong(null)} />}

      {/* changes made from the keyboard or the cell menu; the alternating space makes a repeat read again */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">{edits.said.text}{edits.said.n % 2 ? '\u00a0' : ''}</div>

    </div>
  )
}
