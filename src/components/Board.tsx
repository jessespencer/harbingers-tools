import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { partsComplete, pct, projectTally, songTally, stateOf } from '../progress'
import { cellKey, type CellState, type Column, type Project } from '../types'
import { CellView, Led } from './CellView'
import { Meter } from './ProgressBar'
import { SongDrawer } from './SongDrawer'
import { ThemeToggle } from './ThemeToggle'
import { SyncStatus } from './SyncStatus'
import { ProjectSettingsDialog } from './ProjectSettingsDialog'
import { ask } from './Dialog'
import { navigate } from '../App'

interface Pos { r: number; c: number }

const KEY_STATE: Record<string, CellState> = { '1': 'next', '2': 'progress', '3': 'done' }

export function Board({ project }: { project: Project }) {
  const settings = useStore((s) => s.settings)
  const { setCells, cycleCell, setNote, updateSong, placeSong, addSong, addColumn, renameColumn, deleteColumn, moveColumn, updateSettings, updateProject, deleteProject } = useStore()
  const whiteboard = settings.boardStyle === 'whiteboard'
  const w = settings.inProgressWeight

  const [filterCol, setFilterCol] = useState<string | null>(null)
  const [cursor, setCursor] = useState<Pos>({ r: 0, c: 0 })
  const [anchor, setAnchor] = useState<Pos | null>(null)
  const [noteFor, setNoteFor] = useState<{ songId: string; columnId: string } | null>(null)
  // right-click menu on a cell: set state (incl. N/A) or add a note
  const [moreOpen, setMoreOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [cellMenu, setCellMenu] = useState<{ x: number; y: number; songId: string; columnId: string } | null>(null)
  const [drawerSong, setDrawerSong] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [adding, setAdding] = useState<'song' | 'part' | 'stage' | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [glow, setGlow] = useState<Set<string>>(new Set())
  // keyboard mode shows the cursor box; in mouse mode the highlight just follows the pointer
  const [kbd, setKbd] = useState(false)
  const [hovering, setHovering] = useState(false)
  const lastClick = useRef<Pos | null>(null)
  const dragging = useRef<{ start: Pos; x: number; y: number; moved: boolean } | null>(null)

  const cols = project.columns
  const songs = useMemo(
    () => (filterCol ? project.songs.filter((s) => { const st = stateOf(project, s.id, filterCol); return st !== 'done' && st !== 'na' }) : project.songs),
    [project, filterCol],
  )
  const total = projectTally(project, w)

  // keep cursor in bounds
  useEffect(() => {
    setCursor((p) => ({ r: Math.min(p.r, Math.max(songs.length - 1, 0)), c: Math.min(p.c, Math.max(cols.length - 1, 0)) }))
  }, [songs.length, cols.length])

  // "ready to mix" moment: detect songs whose parts just became complete
  const prevReady = useRef<Map<string, boolean> | null>(null)
  useEffect(() => {
    const now = new Map(project.songs.map((s) => [s.id, partsComplete(project, s)]))
    const prev = prevReady.current
    if (prev) {
      const fresh = project.songs.filter((s) => now.get(s.id) && prev.get(s.id) === false)
      if (fresh.length) {
        setToast(`🎚  ${fresh.map((s) => s.title).join(', ')} ${fresh.length > 1 ? 'are' : 'is'} ready to mix`)
        setGlow(new Set(fresh.map((s) => s.id)))
        setTimeout(() => setGlow(new Set()), 1700)
      }
    }
    prevReady.current = now
  }, [project])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const range = useMemo(() => {
    const a = anchor ?? cursor
    return { r0: Math.min(a.r, cursor.r), r1: Math.max(a.r, cursor.r), c0: Math.min(a.c, cursor.c), c1: Math.max(a.c, cursor.c) }
  }, [anchor, cursor])
  const inRange = (r: number, c: number) => r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1
  const targets = () => {
    const out: { songId: string; columnId: string }[] = []
    for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) {
      if (songs[r] && cols[c]) out.push({ songId: songs[r].id, columnId: cols[c].id })
    }
    return out
  }
  const applyToSelection = (state: CellState) => {
    const t = targets()
    if (!t.length) return
    if (state === 'na' && t.every((x) => stateOf(project, x.songId, x.columnId) === 'na')) state = 'next'
    setCells(project.id, t, state)
  }

  const menuSet = (state: CellState) => {
    const t = targets()
    if (t.length) setCells(project.id, t, state)
    setCellMenu(null)
  }
  const menuNote = () => {
    if (cellMenu) setNoteFor({ songId: cellMenu.songId, columnId: cellMenu.columnId })
    setCellMenu(null)
  }

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable]') || noteFor || adding || settingsOpen) return
      if (e.metaKey || e.ctrlKey) return
      if (moreOpen) { if (e.key === 'Escape') setMoreOpen(false); return }
      if (cellMenu) {
        // while the menu is open its own shortcuts apply
        e.preventDefault()
        if (e.key === 'Escape') setCellMenu(null)
        else if (KEY_STATE[e.key]) menuSet(KEY_STATE[e.key])
        else if (e.key === '0') menuSet('na')
        else if (e.key === 'n') menuNote()
        return
      }
      const moves: Record<string, [number, number]> = {
        ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
        k: [-1, 0], j: [1, 0], h: [0, -1], l: [0, 1], K: [-1, 0], J: [1, 0], H: [0, -1],
      }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        // Alt+↑/↓: move the song itself
        e.preventDefault()
        const up = e.key === 'ArrowUp'
        const song = songs[cursor.r], other = songs[cursor.r + (up ? -1 : 1)]
        if (song && other) {
          placeSong(project.id, song.id, other.id, !up)
          setKbd(true); setAnchor(null)
          setCursor((p) => ({ ...p, r: p.r + (up ? -1 : 1) }))
        }
        return
      }
      if (moves[e.key]) {
        e.preventDefault()
        setKbd(true)
        const [dr, dc] = moves[e.key]
        if (e.shiftKey) setAnchor((a) => a ?? cursor)
        else setAnchor(null)
        setCursor((p) => ({ r: clamp(p.r + dr, 0, songs.length - 1), c: clamp(p.c + dc, 0, cols.length - 1) }))
        return
      }
      const song = songs[cursor.r]
      const col = cols[cursor.c]
      if (KEY_STATE[e.key]) { e.preventDefault(); applyToSelection(KEY_STATE[e.key]); return }
      switch (e.key) {
        case '0': e.preventDefault(); applyToSelection('na'); break
        case ' ': if (song && col) { e.preventDefault(); cycleCell(project.id, song.id, col.id) } break
        case 'n': if (song && col) { e.preventDefault(); setNoteFor({ songId: song.id, columnId: col.id }) } break
        case 'L': if (song) updateSong(project.id, song.id, { locked: !song.locked }); break
        case 'Enter': if (song) { e.preventDefault(); setDrawerSong(song.id) } break
        case 'w': updateSettings({ boardStyle: whiteboard ? 'clean' : 'whiteboard' }); break
        case '/': e.preventDefault(); if (col) { setFilterCol((f) => (f === col.id ? null : col.id)); setCursor((p) => ({ ...p, r: 0 })); setAnchor(null) } break
        case '?': setShowHelp((s) => !s); break
        case 'Escape':
          if (drawerSong) setDrawerSong(null)
          else if (anchor) setAnchor(null)
          else if (filterCol) setFilterCol(null)
          else if (showHelp) setShowHelp(false)
          else navigate('/')
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // mouse: click = cycle, drag = select range, shift-click = extend, alt-click = N/A
  useEffect(() => {
    const up = () => { dragging.current = null }
    window.addEventListener('mouseup', up)
    return () => window.removeEventListener('mouseup', up)
  }, [])
  const onCellDown = (e: React.MouseEvent, r: number, c: number) => {
    if (e.button !== 0) return // right-click opens the cell menu
    e.preventDefault()
    setKbd(false)
    if (e.shiftKey) { setAnchor((a) => a ?? lastClick.current ?? cursor); setCursor({ r, c }); return }
    lastClick.current = { r, c }
    if (e.altKey) {
      const s = songs[r], col = cols[c]
      setCells(project.id, [{ songId: s.id, columnId: col.id }], stateOf(project, s.id, col.id) === 'na' ? 'next' : 'na')
      setCursor({ r, c }); setAnchor(null); return
    }
    dragging.current = { start: { r, c }, x: e.clientX, y: e.clientY, moved: false }
    setCursor({ r, c }); setAnchor(null)
  }
  const onCellEnter = (e: React.MouseEvent, r: number, c: number) => {
    setHovering(true)
    const d = dragging.current
    if (!d) {
      // follow the pointer, unless a range is selected (keys act on that range)
      if (!anchor) { setKbd(false); setCursor({ r, c }) }
      return
    }
    // small hand jitter across a cell edge is still a click, not a drag
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return
    d.moved = true
    setAnchor(d.start); setCursor({ r, c })
  }
  const onCellUp = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    const d = dragging.current
    if (d && !d.moved) cycleCell(project.id, songs[d.start.r].id, cols[d.start.c].id)
    dragging.current = null
  }

  const showHot = kbd || hovering
  // drag a song by its row header to reorder
  // (pointer-based so it works with mouse, trackpad and touch)
  const [dragSongId, setDragSongId] = useState<string | null>(null)
  const [dropAt, setDropAt] = useState<{ id: string; after: boolean } | null>(null)
  const songPress = useRef<{ id: string; y: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const dropRef = useRef<{ id: string; after: boolean } | null>(null)
  const dropTarget = (y: number) => {
    const rows = [...document.querySelectorAll<HTMLElement>('[data-song-row]')]
    for (const el of rows) {
      const b = el.getBoundingClientRect()
      if (y < b.bottom) return { id: el.dataset.songRow!, after: y > b.top + b.height / 2 }
    }
    const last = rows[rows.length - 1]
    return last ? { id: last.dataset.songRow!, after: true } : null
  }
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = songPress.current
      if (!p) return
      if (!p.moved && Math.abs(e.clientY - p.y) < 6) return
      p.moved = true
      setDragSongId(p.id)
      dropRef.current = dropTarget(e.clientY)
      setDropAt(dropRef.current)
    }
    const up = () => {
      const p = songPress.current
      songPress.current = null
      if (p?.moved) {
        const d = dropRef.current
        if (d) placeSong(project.id, p.id, d.id, d.after)
        // swallow the click that follows this pointerup, but only that one
        suppressClick.current = true
        setTimeout(() => { suppressClick.current = false }, 0)
      }
      dropRef.current = null
      setDropAt(null)
      setDragSongId(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
  }, [project.id, placeSong])
  const narrow = useNarrow()
  // compact rail: just the % (no meter) when the panel is open or the screen is narrow
  const compactRail = !!drawerSong || narrow
  const firstStage = cols.findIndex((c) => c.kind === 'stage')
  const partCount = firstStage === -1 ? cols.length : firstStage
  const filterName = cols.find((c) => c.id === filterCol)?.name
  const readyCount = project.songs.filter((s) => partsComplete(project, s)).length
  const left = total.applicable - total.done - total.progress

  // grid: [song][meter][parts...][gap][stages...][add]
  // each column is at least as wide as the longest word in its label (mono 11.5px ≈ 7.9px/char + padding)
  const cellW = (c: Column) => {
    if (whiteboard) return 'minmax(58px, 1fr)'
    const longest = Math.max(0, ...c.name.split(/\s+/).map((w) => w.length))
    return `minmax(${Math.max(58, Math.ceil(longest * 7.9 + 14))}px, 1fr)`
  }
  const progW = compactRail ? 60 : 168
  const colTracks = cols.map((c, i) => (i === firstStage ? `${whiteboard ? 14 : 20}px ${cellW(c)}` : cellW(c))).join(' ')
  const gridTemplate = whiteboard
    ? `${narrow ? 'minmax(150px, 190px)' : 'minmax(220px, 320px)'} 132px ${colTracks} 40px`
    : `${narrow ? 'minmax(150px, 190px)' : 'minmax(220px, 320px)'} ${progW}px ${colTracks} 48px`
  // grid column (1-based) for column index i
  const gc = (i: number) => 3 + i + (firstStage !== -1 && i >= firstStage ? 1 : 0)

  const lineCls = whiteboard ? 'border-t-2 wb-line' : 'border-t border-[var(--line)]'

  return (
    <div className="h-screen flex">
    <div className="flex-1 min-w-0 flex flex-col">
      {/* ---------- top bar ---------- */}
      <header className="px-4 md:px-8 pt-4 md:pt-6 pb-5 md:pb-6 border-b border-[var(--line)] bg-[var(--inset)]">
        <div className="flex items-center justify-between gap-3 mb-4 md:mb-5">
          <button onClick={() => navigate('/')} className="label hover:text-[var(--text)]">‹ All projects</button>
          <div className="flex items-center gap-2">
            <SyncStatus />
            {/* one toolbar: every control is the same 32px-tall bordered chip */}
            <div className="flex h-8 rounded-md bg-[var(--bg)] border border-[var(--line)] p-0.5">
              {(['clean', 'whiteboard'] as const).map((st) => (
                <button key={st} onClick={() => updateSettings({ boardStyle: st })}
                  className={`label !text-[10px] px-3 rounded-[5px] ${settings.boardStyle === st ? '!text-[var(--text)] bg-[var(--panel-2)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'hover:!text-[var(--text)]'}`}>
                  {st === 'clean' ? 'Console' : 'Whiteboard'}
                </button>
              ))}
            </div>
            <button onClick={() => setShowHelp((v) => !v)} title="Keyboard shortcuts (?)"
              className={`hidden md:flex h-8 items-center gap-2 px-3 rounded-md border label !text-[10px] ${showHelp ? 'border-[var(--line-2)] bg-[var(--panel-2)] !text-[var(--text)]' : 'border-[var(--line)] bg-[var(--bg)] hover:!text-[var(--text)] hover:border-[var(--line-2)]'}`}>
              Keys <span className="font-mono text-[var(--faint)]">?</span>
            </button>
            <ThemeToggle />
            <div className="relative">
              <button onClick={() => setMoreOpen((v) => !v)} title="More"
                className={`h-8 w-8 grid place-items-center rounded-md border text-[var(--muted)] hover:text-[var(--text)] ${moreOpen ? 'border-[var(--line-2)] bg-[var(--panel-2)]' : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--line-2)]'}`}>
                <span className="text-base leading-none tracking-[0.1em] -mt-1">···</span>
              </button>
              {moreOpen && (
                <>
                  <div className="fixed inset-0 z-40" onMouseDown={() => setMoreOpen(false)} />
                  <div className="absolute right-0 top-10 z-50 w-48 rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5">
                    <button onClick={() => { setMoreOpen(false); setSettingsOpen(true) }}
                      className="w-full text-left px-2.5 py-2 rounded-md text-[13.5px] text-[var(--text)]/85 hover:bg-[var(--hover-2)]">Project settings…</button>
                    <div className="my-1 border-t border-[var(--line)]" />
                    <button onClick={async () => { setMoreOpen(false); if (await ask({ title: `Delete “${project.title}”?`, body: `All ${project.songs.length} songs and their progress will be deleted.`, confirmLabel: 'Delete project', danger: true })) { deleteProject(project.id); navigate('/') } }}
                      className="w-full text-left px-2.5 py-2 rounded-md text-[13.5px] text-[var(--danger)] hover:bg-[var(--danger)]/10">Delete project…</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end gap-5 lg:gap-10">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="size-2 rounded-full" style={{ background: project.accent, boxShadow: `0 0 8px ${project.accent}` }} />
              <button onClick={() => setSettingsOpen(true)} title="Change type (single / EP / album)"
                className="label hover:!text-[var(--text)] underline decoration-dotted decoration-[var(--faint)] underline-offset-4">{project.type === 'ep' ? 'EP' : project.type}</button>
              <span className="label !text-[var(--faint)]">·</span>
              <input className="label bg-transparent outline-none focus:!text-[var(--text)] min-w-0 placeholder:text-[var(--faint)]" value={project.artist} placeholder="Add artist"
                onChange={(e) => updateProject(project.id, { artist: e.target.value })} />
            </div>
            <input className="bg-transparent text-[28px] md:text-[34px] leading-tight font-semibold tracking-tight outline-none w-full" value={project.title}
              onChange={(e) => updateProject(project.id, { title: e.target.value })} />
          </div>

          <div className="flex flex-wrap items-end gap-x-8 gap-y-4 lg:shrink-0">
            <Stat label="Done" value={total.done} color="var(--led-green)" />
            <Stat label="In prog" value={total.progress} color="var(--led-amber)" />
            <Stat label="Left" value={left} />
            <Stat label="Mix ready" value={`${readyCount}/${project.songs.length}`} />
            <div className="w-full sm:w-72">
              <div className="flex items-baseline justify-between mb-2">
                <span className="label">Tracked</span>
                <span className="font-mono text-[34px] leading-none font-medium tabular-nums">{Math.round(total.percent * 100)}<span className="text-[var(--muted)] text-lg">%</span></span>
              </div>
              <Meter t={total} segments={32} height={12} />
            </div>
          </div>
        </div>
      </header>

      {filterName && (
        <div className="px-4 md:px-8 py-2.5 bg-[var(--led-amber)]/8 border-b border-[var(--led-amber)]/20 flex items-center gap-3 text-sm">
          <span className="led led-progress !size-2" />
          <span className="text-[var(--muted)]">Songs still needing</span> <b className="font-medium">{filterName}</b>
          <span className="font-mono text-xs text-[var(--muted)]">({songs.length})</span>
          <button className="label ml-2 hover:!text-[var(--text)]" onClick={() => setFilterCol(null)}>Clear <kbd>Esc</kbd></button>
        </div>
      )}

      {/* ---------- board ---------- */}
      <div className="flex-1 min-h-0 overflow-auto px-3 md:px-8 py-4 md:py-6">
        <div onMouseLeave={() => setHovering(false)} className={`inline-block min-w-fit ${whiteboard ? 'whiteboard block w-full rounded-lg p-5 shadow-[var(--wb-shadow)] border-[10px] border-[var(--wb-frame)]' : 'panel rounded-xl block w-full ![background:var(--panel)]'}`}>
          {/* section labels */}
          {!whiteboard && (
            <div className="grid border-b border-[var(--line)]" style={{ gridTemplateColumns: gridTemplate }}>
              <div className="sticky left-0 z-[5] bg-[var(--rail)] border-r border-[var(--line)] rounded-tl-xl grid pt-4" style={{ gridColumn: '1 / span 2', gridTemplateColumns: `1fr ${progW}px` }}>
                <div className="label px-3 md:px-5 pb-2">Song</div>
                <div className="label pl-1 pb-2">{compactRail ? '%' : 'Progress'}</div>
              </div>
              {partCount > 0 && (
                <div className="pt-4 px-2" style={{ gridColumn: `${gc(0)} / span ${partCount}` }}>
                  <div className="label !text-[9.5px] pb-2 text-center">Tracking</div>
                </div>
              )}
              {firstStage !== -1 && (
                <div className="pt-4 px-2" style={{ gridColumn: `${gc(firstStage)} / span ${cols.length - firstStage}` }}>
                  <div className="label !text-[9.5px] pb-2 text-center">Stages</div>
                </div>
              )}
            </div>
          )}

          {/* column headers */}
          <div className="grid" style={{ gridTemplateColumns: gridTemplate }}>
            <div style={{ gridColumn: '1 / span 2' }} className={whiteboard ? 'font-marker text-[var(--wb-ink)]/50 px-3 flex items-end pb-2' : 'sticky left-0 z-[5] bg-[var(--rail)] border-r border-[var(--line)]'}>{whiteboard ? 'SONG' : ''}</div>
            {cols.map((c, i) => (
              <div key={c.id} style={{ gridColumn: gc(i) }}>
                <ColumnHeader col={c} whiteboard={whiteboard} active={filterCol === c.id} hot={showHot && cursor.c === i}
                  renaming={renaming === c.id}
                  onFilter={() => { setFilterCol((f) => (f === c.id ? null : c.id)); setAnchor(null) }}
                  onRename={(name) => { if (name.trim()) renameColumn(project.id, c.id, name.trim()); setRenaming(null) }}
                  onStartRename={() => setRenaming(c.id)}
                  onMove={(d) => moveColumn(project.id, c.id, d)}
                  onDelete={async () => { if (await ask({ title: `Delete the “${c.name}” column?`, body: 'Its state and notes on every song are removed.', confirmLabel: 'Delete column', danger: true })) deleteColumn(project.id, c.id) }} />
              </div>
            ))}
            <div style={{ gridColumn: gc(cols.length - 1) + 1 }} className="flex items-end justify-center pb-2">
              <button title="Add column" onClick={() => setAdding('part')}
                className={`size-6 rounded font-mono ${whiteboard ? 'text-[var(--wb-ink)]/50 hover:bg-[var(--wb-ink)]/10' : 'text-[var(--faint)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]'}`}>+</button>
            </div>
          </div>

          {/* rows */}
          {songs.map((s, r) => {
            const t = songTally(project, s, w)
            const ready = partsComplete(project, s)
            const open = drawerSong === s.id
            const hotRow = (showHot && cursor.r === r) || open
            return (
              <div key={s.id}
                className={`grid relative ${dragSongId === s.id ? 'opacity-40' : ''} ${lineCls} ${glow.has(s.id) ? 'row-glow' : ''} ${!whiteboard && hotRow ? 'bg-[var(--hover)]' : ''}`}
                style={{ gridTemplateColumns: gridTemplate, height: whiteboard ? 52 : 58 }}
                data-song-row={s.id}>
                {dropAt?.id === s.id && dragSongId !== s.id && (
                  <span className={`absolute inset-x-0 h-[2px] z-[6] pointer-events-none ${dropAt.after ? '-bottom-px' : '-top-px'}`}
                    style={{ background: whiteboard ? 'var(--wb-blue)' : project.accent, boxShadow: whiteboard ? undefined : `0 0 8px ${project.accent}` }} />
                )}
                {/* row header: number, title, progress. Click to open the song panel */}
                <button onClick={() => {
                    if (suppressClick.current) { suppressClick.current = false; return }
                    setDrawerSong((cur) => (cur === s.id ? null : s.id))
                  }}
                  onPointerDown={(e) => { if (e.button === 0) songPress.current = { id: s.id, y: e.clientY, moved: false } }}
                  title="Click: open song · Drag: reorder · Alt+↑/↓: move"
                  className={`group/rh relative grid items-center text-left min-w-0 select-none transition-colors ${whiteboard ? 'font-marker text-[19px] uppercase tracking-wide' : `sticky left-0 z-[5] border-r border-[var(--line)] ${open ? 'bg-[var(--rail-hi)]' : 'bg-[var(--rail)] hover:bg-[var(--rail-hi)]'}`}`}
                  style={{ gridColumn: '1 / span 2', gridTemplateColumns: whiteboard ? '1fr 132px' : `1fr ${progW}px` }}>
                  {!whiteboard && open && <span className="absolute left-0 inset-y-2 w-[3px] rounded-r" style={{ background: project.accent, boxShadow: `0 0 8px ${project.accent}` }} />}
                  <span className="px-3 md:px-5 flex items-center gap-2 md:gap-3 min-w-0">
                    {!whiteboard && (
                      <span className="relative font-mono text-[12px] text-[var(--faint)] tabular-nums w-6 shrink-0 cursor-grab active:cursor-grabbing">
                        <span className="group-hover/rh:opacity-0">{String(r + 1).padStart(2, '0')}</span>
                        <span aria-hidden className="absolute inset-0 grid place-items-center text-[var(--muted)] opacity-0 group-hover/rh:opacity-100 text-[14px] leading-none">⠿</span>
                      </span>
                    )}
                    <span className={`truncate ${whiteboard ? (hotRow ? 'text-[var(--wb-blue)]' : '') : `text-[15px] md:text-[16px] font-medium ${hotRow || open ? 'text-[var(--text)]' : 'text-[var(--text)]/85'}`}`}>{s.title}</span>
                    {s.locked && <span title="Locked" className="text-[11px] opacity-70 shrink-0">🔒</span>}
                    {!whiteboard && <span className={`ml-auto shrink-0 text-[var(--muted)] transition-opacity ${open ? 'opacity-100' : 'opacity-0 group-hover/rh:opacity-100'}`}>›</span>}
                  </span>
                  <span className="flex items-center gap-2.5 pr-2 md:pr-3">
                    {whiteboard ? (
                      <span className="font-marker text-sm ml-auto">{pct(t.percent)}</span>
                    ) : (
                      <>
                        {!compactRail && <span className="flex-1"><Meter t={t} segments={10} height={8} gap={2} /></span>}
                        <span className={`font-mono text-[14px] tabular-nums w-11 ml-auto text-right ${t.percent >= 1 ? 'text-[var(--led-green)]' : 'text-[var(--muted)]'}`}>{pct(t.percent)}</span>
                      </>
                    )}
                  </span>
                </button>
                {cols.map((c, ci) => {
                  const cell = project.cells[cellKey(s.id, c.id)]
                  const hotCol = showHot && cursor.c === ci
                  return (
                    <div key={c.id} style={{ gridColumn: gc(ci) }}
                      className={`cursor-pointer ${whiteboard ? 'border-l wb-line' : hotCol ? 'bg-[var(--hover)]' : ''}`}
                      onMouseDown={(e) => onCellDown(e, r, ci)} onMouseEnter={(e) => onCellEnter(e, r, ci)} onMouseUp={onCellUp}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        // right-click inside a selection acts on the whole selection
                        if (!(anchor && inRange(r, ci))) { setCursor({ r, c: ci }); setAnchor(null) }
                        setCellMenu({ x: e.clientX, y: e.clientY, songId: s.id, columnId: c.id })
                      }}>
                      <CellView state={cell?.state ?? 'next'} note={cell?.note} whiteboard={whiteboard}
                        cursor={kbd && cursor.r === r && cursor.c === ci} selected={!!anchor && inRange(r, ci)} />
                    </div>
                  )
                })}
                {ready && !whiteboard && (
                  <div style={{ gridColumn: gc(cols.length - 1) + 1 }} className="grid place-items-center" title="All parts tracked: ready to mix">
                    <span className="font-mono text-[9px] tracking-wider text-[var(--led-green)]">RDY</span>
                  </div>
                )}
              </div>
            )
          })}

          {/* add song */}
          {!filterCol && (
            <div className={`${lineCls} px-4 py-2.5`}>
              {adding === 'song' ? (
                <div className="max-w-sm"><InlineInput placeholder="Song title · Enter to add · Esc to stop" keepOpen
                  onSubmit={(v) => v && addSong(project.id, v)} onCancel={() => setAdding(null)} /></div>
              ) : (
                <button onClick={() => setAdding('song')} className={whiteboard ? 'font-marker text-sm text-[var(--wb-ink)]/40 hover:text-[var(--wb-ink)]/70' : 'label hover:!text-[var(--text)]'}>+ Add song</button>
              )}
            </div>
          )}
        </div>

        {(adding === 'part' || adding === 'stage') && (
          <div className="mt-4 flex items-center gap-2 max-w-md">
            <select value={adding} onChange={(e) => setAdding(e.target.value as 'part' | 'stage')}
              className="rounded-md bg-[var(--panel)] border border-[var(--line)] px-2 py-2 text-sm">
              <option value="part">Part</option><option value="stage">Stage</option>
            </select>
            <InlineInput placeholder="Column name, e.g. Banjo" onSubmit={(v) => { if (v) addColumn(project.id, v, adding); setAdding(null) }} onCancel={() => setAdding(null)} />
          </div>
        )}
      </div>

      {/* ---------- legend strip ---------- */}
      <footer className="px-4 md:px-8 py-2.5 border-t border-[var(--line)] bg-[var(--inset)] flex flex-wrap items-center gap-x-6 gap-y-2">
        <LegendItem state="done" label="Done" />
        <LegendItem state="progress" label="In progress" />
        <LegendItem state="next" label="Next up" />
        <LegendItem state="na" label="N/A" />
        <span className="ml-auto label !normal-case !tracking-normal hidden xl:flex items-center gap-1.5 whitespace-nowrap">
          click cycles · drag selects · right-click menu · <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>0</kbd> set · <kbd>/</kbd> filter · <kbd>n</kbd> note · <kbd>?</kbd> all keys
        </span>
      </footer>

    </div>

      {showHelp && <HelpPanel onClose={() => setShowHelp(false)} />}

      {settingsOpen && <ProjectSettingsDialog project={project} onClose={() => setSettingsOpen(false)} />}

      {cellMenu && (
        <CellMenu
          x={cellMenu.x} y={cellMenu.y}
          count={targets().length}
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

      {toast && (
        <div className="toast-in fixed bottom-16 left-1/2 z-50 panel rounded-lg px-5 py-3 flex items-center gap-3">
          <span className="led led-done" />
          <span className="text-sm">{toast}</span>
        </div>
      )}
    </div>
  )
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

function Stat({ label, value, color }: { label: string; value: number | string; color?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label flex items-center gap-1.5">
        {color && <span className="size-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />}{label}
      </span>
      <span className="font-mono text-xl tabular-nums leading-none">{value}</span>
    </div>
  )
}

function LegendItem({ state, label }: { state: CellState; label: string }) {
  return <span className="flex items-center gap-2 label !text-[10px] whitespace-nowrap"><span className="w-3 grid place-items-center"><Led state={state} animate={false} /></span>{label}</span>
}

function ColumnHeader({ col, whiteboard, active, hot, renaming, onFilter, onRename, onStartRename, onMove, onDelete }: {
  col: Column; whiteboard: boolean; active: boolean; hot: boolean; renaming: boolean
  onFilter: () => void; onRename: (n: string) => void; onStartRename: () => void; onMove: (d: number) => void; onDelete: () => void
}) {
  if (renaming) {
    return <div className={`${whiteboard ? 'h-32' : 'h-16'} flex items-end pb-2 px-1`}><InlineInput initial={col.name} onSubmit={onRename} onCancel={() => onRename(col.name)} small /></div>
  }
  return (
    <div className={`group relative ${whiteboard ? 'h-32' : 'h-16'} ${!whiteboard && hot ? 'bg-[var(--hover)]' : ''}`}>
      <button onClick={onFilter} onDoubleClick={onStartRename} title="Click: songs still needing this · Double-click: rename"
        className={whiteboard
          ? `absolute bottom-2 left-1/2 origin-bottom-left -rotate-[58deg] whitespace-nowrap font-marker text-[15px] uppercase ${active ? 'text-[var(--wb-active)]' : hot ? 'text-[var(--wb-blue)]' : 'text-[var(--wb-ink)]/80'}`
          : `absolute inset-0 flex items-end justify-center pb-3`}>
        {whiteboard ? col.name : (
          <span className={`font-mono text-[11.5px] leading-[1.25] uppercase tracking-[0.08em] text-center px-1 transition-colors ${active ? 'text-[var(--led-amber)]' : hot ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}>
            {col.name}
          </span>
        )}
      </button>
      <div className={`absolute top-0.5 inset-x-0 hidden group-hover:flex justify-center gap-1 text-[9px] ${whiteboard ? 'text-[var(--wb-ink)]/60' : 'text-[var(--faint)]'}`}>
        <button className="px-0.5 hover:text-[var(--text)]" title="Move left" onClick={() => onMove(-1)}>◀</button>
        <button className="px-0.5 hover:text-[var(--danger)]" title="Delete column" onClick={onDelete}>✕</button>
        <button className="px-0.5 hover:text-[var(--text)]" title="Move right" onClick={() => onMove(1)}>▶</button>
      </div>
    </div>
  )
}

function InlineInput({ initial = '', placeholder, onSubmit, onCancel, keepOpen, small }: {
  initial?: string; placeholder?: string; onSubmit: (v: string) => void; onCancel: () => void; keepOpen?: boolean; small?: boolean
}) {
  const [v, setV] = useState(initial)
  return (
    <input autoFocus value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => (keepOpen ? onCancel() : onSubmit(v.trim()))}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') { onSubmit(v.trim()); if (keepOpen) setV('') }
        if (e.key === 'Escape') onCancel()
      }}
      className={`w-full rounded-md bg-[var(--bg)] text-[var(--text)] border border-[var(--line)] outline-none focus:border-[var(--focus)] ${small ? 'px-1.5 py-1 text-xs' : 'px-3 py-2 text-sm'}`} />
  )
}

function NoteEditor({ title, initial, onSave, onCancel }: { title: string; initial: string; onSave: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial)
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center" onMouseDown={onCancel}>
      <div onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl bg-[var(--panel)] border border-[var(--line)] p-5 flex flex-col gap-3">
        <div className="text-sm font-semibold">{title}</div>
        <textarea autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="e.g. redo V2 doubles, needs a warmer tone"
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSave(v) }
            if (e.key === 'Escape') onCancel()
          }}
          className="h-28 resize-none rounded-md bg-[var(--bg)] border border-[var(--line)] px-3 py-2 text-sm outline-none focus:border-[var(--focus)]" />
        <div className="text-xs text-[var(--muted)]"><kbd>Enter</kbd> save · <kbd>Shift</kbd>+<kbd>Enter</kbd> newline · <kbd>Esc</kbd> cancel</div>
      </div>
    </div>
  )
}

function HelpPanel({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ['Click', 'Cycle Next → In progress → Done'],
    ['Drag / Shift-click', 'Select a range'],
    ['Alt-click', 'Toggle N/A'],
    ['Right-click', 'Cell menu: set state, N/A, note'],
    ['← ↑ → ↓ / h j k l', 'Move cursor (Shift to select)'],
    ['1 2 3 0', 'Next / In progress / Done / N/A'],
    ['Space', 'Cycle the cursor cell'],
    ['n', 'Note on the cursor cell'],
    ['Enter', 'Open song'],
    ['L', 'Lock / unlock song'],
    ['⌥ ↑ / ↓', 'Move song up / down'],
    ['Drag song name', 'Reorder songs'],
    ['/', 'Filter to songs still needing this column'],
    ['w', 'Toggle whiteboard style'],
    ['Esc', 'Clear selection → filter → back'],
  ]
  return (
    <div className="fixed right-6 bottom-6 z-40 w-80 rounded-xl bg-[var(--panel)] border border-[var(--line)] p-4 shadow-2xl">
      <div className="flex justify-between mb-3"><span className="text-sm font-semibold">Keyboard</span><button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--text)]">✕</button></div>
      <div className="flex flex-col gap-1.5 text-xs">
        {rows.map(([k, d]) => <div key={k} className="flex justify-between gap-3"><span className="text-[var(--muted)]">{k}</span><span className="text-right">{d}</span></div>)}
      </div>
    </div>
  )
}

/** True below 768px: the board switches to a slim song rail. */
function useNarrow() {
  const q = '(max-width: 767px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}

const MENU_ITEMS: { state: CellState; label: string; key: string }[] = [
  { state: 'next', label: 'Next up', key: '1' },
  { state: 'progress', label: 'In progress', key: '2' },
  { state: 'done', label: 'Done', key: '3' },
  { state: 'na', label: 'N/A: not on this song', key: '0' },
]

function CellMenu({ x, y, count, current, hasNote, onSet, onNote, onClose }: {
  x: number; y: number; count: number; current: CellState; hasNote: boolean
  onSet: (s: CellState) => void; onNote: () => void; onClose: () => void
}) {
  // keep the menu on screen
  const W = 236, H = 232
  const left = Math.min(x, window.innerWidth - W - 8)
  const top = Math.min(y, window.innerHeight - H - 8)
  return (
    <div className="fixed inset-0 z-50" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose() }}>
      <div role="menu" onMouseDown={(e) => e.stopPropagation()}
        className="absolute rounded-lg bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-1.5"
        style={{ left, top, width: W }}>
        {count > 1 && <div className="label !text-[9.5px] px-2.5 pt-1 pb-1.5">{count} cells</div>}
        {MENU_ITEMS.map((it) => {
          const on = count === 1 && current === it.state
          return (
            <button key={it.state} role="menuitem" onClick={() => onSet(it.state)}
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-left text-[13.5px] hover:bg-[var(--hover-2)] ${on ? 'text-[var(--text)]' : 'text-[var(--text)]/85'}`}>
              <span className="w-4 grid place-items-center"><Led state={it.state} animate={false} /></span>
              <span className="flex-1">{it.label}</span>
              {on ? <span className="text-[var(--led-green)] text-xs">✓</span> : <kbd>{it.key}</kbd>}
            </button>
          )
        })}
        {count === 1 && (
          <>
            <div className="my-1.5 border-t border-[var(--line)]" />
            <button role="menuitem" onClick={onNote}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-left text-[13.5px] text-[var(--text)]/85 hover:bg-[var(--hover-2)]">
              <span className="w-4 text-center text-[var(--muted)]">✎</span>
              <span className="flex-1">{hasNote ? 'Edit note…' : 'Add note…'}</span>
              <kbd>n</kbd>
            </button>
          </>
        )}
      </div>
    </div>
  )
}
