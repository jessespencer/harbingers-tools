import { Wordmark } from './Wordmark'
import { confirmDelete, toast } from './Toasts'
import { useFocusTrap } from '../useFocusTrap'
import { Menu, MenuDivider, MenuItem, useMenuKeys } from './Menu'
import { IconButton } from './IconButton'
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Ellipsis, Pencil, Lock, Plus, Presentation, SlidersVertical, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { phaseIndex, phasesOf, phaseSummary, pct, projectDone, projectStatus, projectTally, readyToMix, songDone, songStage, songTally, stateOf } from '../progress'
import { cellKey, type CellState, type Column, type Project } from '../types'
import { AddColumnDialog } from './AddColumnDialog'
import { CellView, Led } from './CellView'
import { Meter } from './ProgressBar'
import { SongDrawer } from './SongDrawer'
import { ThemeToggle } from './ThemeToggle'
import { SyncStatus } from './SyncStatus'
import { LocalChip } from './LocalNotice'
import { ProjectSettingsDialog } from './ProjectSettingsDialog'
import { Cover } from './Cover'
import { navigate } from '../App'
import { shouldIgnoreBoardKey } from '../boardKeys'
import { createLongPress, newPress, pressMove, TOUCH_HOLD_MS, type Press } from '../pointerPress'
import { cellChangeAnnouncement, cellLabel } from '../a11y'

interface Pos { r: number; c: number }

const KEY_STATE: Record<string, CellState> = { '1': 'next', '2': 'progress', '3': 'done' }

export function Board({ project }: { project: Project }) {
  const settings = useStore((s) => s.settings)
  const { setCells, cycleCell, setNote, updateSong, placeSong, addSong, renameColumn, deleteColumn, moveColumn, placeColumn, updateSettings, updateProject, deleteProject } = useStore()
  const whiteboard = settings.boardStyle === 'whiteboard'
  const w = settings.inProgressWeight

  const [filterCol, setFilterCol] = useState<string | null>(null)
  const [cursor, setCursor] = useState<Pos>({ r: 0, c: 0 })
  const [anchor, setAnchor] = useState<Pos | null>(null)
  const [noteFor, setNoteFor] = useState<{ songId: string; columnId: string } | null>(null)
  // right-click menu on a cell: set state (incl. N/A) or add a note
  const [settingsOpen, setSettingsOpen] = useState<boolean | 'release'>(false)
  const [cellMenu, setCellMenu] = useState<{ x: number; y: number; songId: string; columnId: string } | null>(null)
  const [drawerSong, setDrawerSong] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [adding, setAdding] = useState<'song' | null>(null)
  const [addingColumn, setAddingColumn] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [glow, setGlow] = useState<Set<string>>(new Set())
  // keyboard mode shows the cursor box; in mouse mode the highlight just follows the pointer
  const [kbd, setKbd] = useState(false)
  const [hovering, setHovering] = useState(false)
  const lastClick = useRef<Pos | null>(null)
  // set by the arrow keys: move DOM focus to the new cursor cell so a screen reader reads it
  const focusCursor = useRef(false)
  // the board's live region: what just changed, from the keyboard or the cell menu (never remote sync)
  const [said, setSaid] = useState({ text: '', n: 0 })
  const announce = (text: string) => { if (text) setSaid((p) => ({ text, n: p.n + 1 })) }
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

  // moments: a song becomes ready to mix, ready to master, or done; the whole record is done
  const done = projectDone(project)
  const [celebrate, setCelebrate] = useState(false)
  const prevStages = useRef<{ stages: Map<string, number>; done: boolean } | null>(null)
  useEffect(() => {
    const N = phasesOf(project).length
    // songs with nothing to do sit at -1, so they never "finish"
    const stageOf = (sid: string) => {
      const s = project.songs.find((x) => x.id === sid)!
      if (songDone(project, s)) return N
      const st = songStage(project, s)
      return st < N ? st : -1
    }
    const stages = new Map(project.songs.map((s) => [s.id, stageOf(s.id)]))
    const prev = prevStages.current
    if (prev) {
      const lit = (ids: string[]) => { setGlow(new Set(ids)); setTimeout(() => setGlow(new Set()), 1700) }
      if (done && !prev.done) {
        toast(`“${project.title}” is done: every song is mastered`, { good: true })
        lit(project.songs.map((s) => s.id))
        setCelebrate(true); setTimeout(() => setCelebrate(false), 2400)
      } else {
        const moved = project.songs.filter((s) => prev.stages.has(s.id) && stages.get(s.id)! > prev.stages.get(s.id)!)
        const say = (at: number, what: string) => {
          const these = moved.filter((s) => stages.get(s.id) === at)
          if (these.length) toast(`${these.map((s) => s.title).join(', ')} ${these.length > 1 ? 'are' : 'is'} ${what}`, { good: true })
          return these
        }
        const shown = [...say(phaseIndex(project, 'mix'), 'ready to mix'), ...say(phaseIndex(project, 'master'), 'ready to master'), ...say(N, 'done')]
        if (shown.length) lit(shown.map((s) => s.id))
      }
    }
    prevStages.current = { stages, done }
  }, [project, done])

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
  /** Drop cells on locked songs; if that leaves nothing, say why (and offer to unlock). */
  const unlockedOnly = (t: { songId: string; columnId: string }[]) => {
    const open = t.filter((x) => !project.songs.find((s) => s.id === x.songId)?.locked)
    if (t.length && !open.length) {
      const ids = [...new Set(t.map((x) => x.songId))]
      const names = ids.map((id) => project.songs.find((s) => s.id === id)?.title).filter(Boolean)
      toast(`${names.length === 1 ? `“${names[0]}” is` : `${names.length} songs are`} locked`, {
        action: { label: 'Unlock', run: () => ids.forEach((id) => updateSong(project.id, id, { locked: false })) },
      })
    }
    return open
  }
  /** Say what was set; when every cell was locked the Unlock toast already says why. */
  const announceSet = (all: { songId: string; columnId: string }[], open: { songId: string; columnId: string }[], state: CellState) => {
    if (!open.length) return
    const named = open.map((x) => ({ song: project.songs.find((s) => s.id === x.songId)?.title ?? '', column: cols.find((c) => c.id === x.columnId)?.name ?? '' }))
    announce(cellChangeAnnouncement(named, state, all.length - open.length))
  }
  const applyToSelection = (state: CellState) => {
    const all = targets()
    const t = unlockedOnly(all)
    if (!t.length) return
    if (state === 'na' && t.every((x) => stateOf(project, x.songId, x.columnId) === 'na')) state = 'next'
    setCells(project.id, t, state)
    announceSet(all, t, state)
  }

  const menuSet = (state: CellState) => {
    const all = targets()
    const t = unlockedOnly(all)
    if (t.length) { setCells(project.id, t, state); announceSet(all, t, state) }
    setCellMenu(null)
  }
  const menuNote = () => {
    if (cellMenu) setNoteFor({ songId: cellMenu.songId, columnId: cellMenu.columnId })
    setCellMenu(null)
  }

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shouldIgnoreBoardKey(e, document) || noteFor || adding || addingColumn || settingsOpen) return
      if (e.metaKey || e.ctrlKey) return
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
          focusCursor.current = true
          setKbd(true); setAnchor(null)
          setCursor((p) => ({ ...p, r: p.r + (up ? -1 : 1) }))
        }
        return
      }
      if (moves[e.key]) {
        e.preventDefault()
        setKbd(true)
        focusCursor.current = true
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
        case ' ': if (song && col) {
          e.preventDefault()
          const one = [{ songId: song.id, columnId: col.id }]
          if (unlockedOnly(one).length) {
            cycleCell(project.id, song.id, col.id)
            const now = useStore.getState().projects.find((p) => p.id === project.id)
            if (now) announceSet(one, one, stateOf(now, song.id, col.id))
          }
        } break
        case 'n': if (song && col) { e.preventDefault(); setNoteFor({ songId: song.id, columnId: col.id }) } break
        case 'L': if (song) { updateSong(project.id, song.id, { locked: !song.locked }); announce(`${song.title} ${song.locked ? 'unlocked' : 'locked'}`) } break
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
  // roving focus: only a cursor move from the keyboard takes focus, never page load or the mouse
  useEffect(() => {
    if (!focusCursor.current) return
    focusCursor.current = false
    tableRef.current?.querySelector<HTMLElement>(`[data-cell="${cursor.r}:${cursor.c}"]`)?.focus()
  }, [cursor])

  // mouse: click = cycle, drag = select range, shift-click = extend, alt-click = N/A
  useEffect(() => {
    const up = () => { dragging.current = null }
    window.addEventListener('mouseup', up)
    return () => window.removeEventListener('mouseup', up)
  }, [])
  // touch: a long-press on a cell opens the cell menu (iOS has no contextmenu on long-press)
  const [cellHold] = useState(() => createLongPress())
  // the compatibility mouse events and click a browser sends after a touch, swallowed after a hold
  const swallowTapUntil = useRef(0)
  const swallowTap = () => { swallowTapUntil.current = Date.now() + 400 }
  const openCellMenu = (r: number, ci: number, x: number, y: number) => {
    // inside a selection the menu acts on the whole selection
    if (!(anchor && inRange(r, ci))) { setCursor({ r, c: ci }); setAnchor(null) }
    setCellMenu({ x, y, songId: songs[r].id, columnId: cols[ci].id })
  }
  const onCellDown = (e: React.MouseEvent, r: number, c: number) => {
    if (e.button !== 0) return // right-click opens the cell menu
    if (Date.now() < swallowTapUntil.current) { e.preventDefault(); return }
    e.preventDefault()
    setKbd(false)
    if (e.shiftKey) { setAnchor((a) => a ?? lastClick.current ?? cursor); setCursor({ r, c }); return }
    lastClick.current = { r, c }
    if (e.altKey) {
      const s = songs[r], col = cols[c]
      if (unlockedOnly([{ songId: s.id, columnId: col.id }]).length) setCells(project.id, [{ songId: s.id, columnId: col.id }], stateOf(project, s.id, col.id) === 'na' ? 'next' : 'na')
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
    if (Date.now() < swallowTapUntil.current) { dragging.current = null; return }
    const d = dragging.current
    if (d && !d.moved && unlockedOnly([{ songId: songs[d.start.r].id, columnId: cols[d.start.c].id }]).length) cycleCell(project.id, songs[d.start.r].id, cols[d.start.c].id)
    dragging.current = null
  }

  const showHot = kbd || hovering
  // drag a song by its row header to reorder
  // (pointer-based so it works with mouse, trackpad and touch)
  const [dragSongId, setDragSongId] = useState<string | null>(null)
  const [dropAt, setDropAt] = useState<{ id: string; after: boolean } | null>(null)
  // on touch a press only arms after a still hold (TOUCH_HOLD_MS), so a swipe on a row header still scrolls
  const songPress = useRef<(Press & { id: string }) | null>(null)
  const suppressClick = useRef(false)
  const pressSong = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return
    const p = { ...newPress(e), id }
    songPress.current = p
    if (p.touch) setTimeout(() => { if (songPress.current === p) { p.armed = true; setDragSongId(id) } }, TOUCH_HOLD_MS)
  }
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
    const reset = () => {
      songPress.current = null
      dropRef.current = null
      setDropAt(null)
      setDragSongId(null)
    }
    const move = (e: PointerEvent) => {
      const p = songPress.current
      if (!p) return
      const step = pressMove(p, e, 'y')
      if (step === 'cancel') return reset()
      if (step === 'wait') return
      p.moved = true
      setDragSongId(p.id)
      dropRef.current = dropTarget(e.clientY)
      setDropAt(dropRef.current)
    }
    const up = (e: PointerEvent) => {
      const p = songPress.current
      if (p && e.pointerId !== p.pointerId) return
      if (p?.moved) {
        const d = dropRef.current
        if (d) placeSong(project.id, p.id, d.id, d.after)
      }
      if (p?.moved || (p?.touch && p.armed)) {
        // swallow the click that follows this pointerup, but only that one
        suppressClick.current = true
        setTimeout(() => { suppressClick.current = false }, 0)
        if (p.touch) swallowTap()
      }
      reset()
    }
    // the browser took the gesture (a scroll): drop the press, place nothing
    const cancel = (e: PointerEvent) => { if (songPress.current?.pointerId === e.pointerId) reset() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [project.id, placeSong])
  // drag a column by its name to reorder, within its own phase
  const tableRef = useRef<HTMLDivElement>(null)
  const [dragColId, setDragColId] = useState<string | null>(null)
  const [colDrop, setColDrop] = useState<{ id: string; after: boolean; x: number } | null>(null)
  const colPress = useRef<(Press & { id: string }) | null>(null)
  const colDropRef = useRef<{ id: string; after: boolean; x: number } | null>(null)
  const suppressColClick = useRef(false)
  const pressColumn = (e: React.PointerEvent, id: string) => {
    const p = { ...newPress(e), id }
    colPress.current = p
    if (p.touch) setTimeout(() => { if (colPress.current === p) { p.armed = true; setDragColId(id) } }, TOUCH_HOLD_MS)
  }
  // touch: once a hold has armed a drag, the finger moves the song or column, not the page;
  // after a hold, the browser's own click (and mouse events) on lift are swallowed
  useEffect(() => {
    const el = tableRef.current
    if (!el) return
    const onMove = (e: TouchEvent) => {
      const p = songPress.current ?? colPress.current
      if (p?.touch && p.armed && e.cancelable) e.preventDefault()
    }
    const onEnd = (e: TouchEvent) => {
      if (Date.now() < swallowTapUntil.current && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd, { passive: false })
    return () => { el.removeEventListener('touchmove', onMove); el.removeEventListener('touchend', onEnd) }
  }, [])
  useEffect(() => {
    const target = (x: number, kind: string) => {
      const heads = [...document.querySelectorAll<HTMLElement>(`[data-col-head][data-col-kind="${kind}"]`)]
      const box = tableRef.current?.getBoundingClientRect()
      if (!heads.length || !box) return null
      const at = (el: HTMLElement, after: boolean) => {
        const b = el.getBoundingClientRect()
        return { id: el.dataset.colHead!, after, x: (after ? b.right : b.left) - box.left }
      }
      for (const el of heads) {
        const b = el.getBoundingClientRect()
        if (x < b.right) return at(el, x > b.left + b.width / 2)
      }
      return at(heads[heads.length - 1], true)
    }
    const reset = () => {
      colPress.current = null
      colDropRef.current = null
      setColDrop(null)
      setDragColId(null)
    }
    const move = (e: PointerEvent) => {
      const p = colPress.current
      if (!p) return
      const step = pressMove(p, e, 'x')
      if (step === 'cancel') return reset()
      if (step === 'wait') return
      p.moved = true
      setDragColId(p.id)
      const kind = document.querySelector<HTMLElement>(`[data-col-head="${p.id}"]`)?.dataset.colKind ?? 'part'
      colDropRef.current = target(e.clientX, kind)
      setColDrop(colDropRef.current)
    }
    const up = (e: PointerEvent) => {
      const p = colPress.current
      if (p && e.pointerId !== p.pointerId) return
      if (p?.moved) {
        const d = colDropRef.current
        if (d) placeColumn(project.id, p.id, d.id, d.after)
      }
      if (p?.moved || (p?.touch && p.armed)) {
        suppressColClick.current = true
        setTimeout(() => { suppressColClick.current = false }, 0)
        if (p.touch) swallowTap()
      }
      reset()
    }
    const cancel = (e: PointerEvent) => { if (colPress.current?.pointerId === e.pointerId) reset() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [project.id, placeColumn])

  const narrow = useNarrow()
  // compact rail: just the % (no meter) when the panel is open or the screen is narrow
  const compactRail = !!drawerSong || narrow
  // columns are kept in section order; each section with columns gets a label
  const groups = phasesOf(project).map((ph) => ({ ph, start: cols.findIndex((c) => c.kind === ph.kind), count: cols.filter((c) => c.kind === ph.kind).length })).filter((g) => g.count)
  const startsGroup = (i: number) => groups.some((g, gi) => gi > 0 && g.start === i)
  const filterName = cols.find((c) => c.id === filterCol)?.name
  const status = projectStatus(project)
  const summary = phaseSummary(project, w)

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

  return (
    <div className="h-full flex">
    <div className="flex-1 min-w-0 flex flex-col">
      {/* ---------- top bar ---------- */}
      <header className={`${project.artwork ? 'art-header ' : ''}relative isolate overflow-clip px-4 md:px-8 pt-4 md:pt-6 pb-5 md:pb-6 border-b border-[var(--line)] bg-[var(--inset)]`}>
        {/* the artwork, full-bleed behind the header, shaded so the text and stats stay readable */}
        {project.artwork && (
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <img src={project.artwork} alt="" draggable={false} className="size-full object-cover object-center scale-105 blur-[2px] saturate-[.7] opacity-45" />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--inset) 72%, transparent) 0%, color-mix(in srgb, var(--inset) 55%, transparent) 30%, color-mix(in srgb, var(--inset) 30%, transparent) 55%, color-mix(in srgb, var(--inset) 88%, transparent) 100%)' }} />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent from-50% to-[var(--inset)]/70" />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 mb-4 md:mb-5">
          <button onClick={() => navigate('/')} className="label hover:text-[var(--text)]">‹ All projects</button>
          <div className="flex items-center gap-2">
            <SyncStatus />
            <LocalChip />
            {/* one toolbar: every control is the same 32px-tall bordered chip */}
            <div className="flex h-8 rounded-md bg-[var(--bg)] border border-[var(--line)] p-0.5">
              {(['clean', 'whiteboard'] as const).map((st) => (
                <button key={st} onClick={() => updateSettings({ boardStyle: st })}
                  data-tip={st === 'clean' ? 'Console' : 'Whiteboard'} data-tip-key="W" aria-label={st === 'clean' ? 'Console style' : 'Whiteboard style'} aria-pressed={settings.boardStyle === st}
                  className={`hit w-8 grid place-items-center rounded-[5px] ${settings.boardStyle === st ? 'text-[var(--text)] bg-[var(--panel-2)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>
                  {st === 'clean' ? <SlidersVertical size={15} strokeWidth={1.75} /> : <Presentation size={15} strokeWidth={1.75} />}
                </button>
              ))}
            </div>
            <ThemeToggle />
            <Menu label="More" icon={<Ellipsis size={16} strokeWidth={1.75} />} width="w-48">
              {(close) => <>
                <MenuItem onClick={() => { close(); setSettingsOpen(true) }}>Project settings…</MenuItem>
                <MenuDivider />
                <MenuItem danger onClick={async () => {
                  close()
                  const n = project.songs.length
                  const ok = await confirmDelete({
                    projectId: project.id, title: `Delete “${project.title}”?`, done: `Deleted “${project.title}”`,
                    body: `Its ${n} ${n === 1 ? 'song' : 'songs'} and all their progress and notes go with it.`,
                  }, () => deleteProject(project.id))
                  if (ok) navigate('/')
                }}>Delete project…</MenuItem>
              </>}
            </Menu>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center gap-5 xl:gap-10">
          <div className="min-w-0 flex-1 flex items-center gap-4 md:gap-6">
          <button onClick={() => setSettingsOpen(true)} data-tip={project.artwork ? 'Change artwork' : 'Add artwork'} aria-label={project.artwork ? 'Change artwork' : 'Add artwork'}
            className="shrink-0 rounded-md shadow-[var(--shadow-pop)] hover:brightness-110 transition-[filter]">
            <Cover project={project} className="size-16 md:size-[104px]" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              {project.accent && <span className="size-2 rounded-full" style={{ background: project.accent, boxShadow: `0 0 8px ${project.accent}` }} />}
              <button onClick={() => setSettingsOpen(true)} data-tip="Change type (single / EP / album)"
                className="label hover:!text-[var(--text)] underline decoration-dotted decoration-[var(--faint)] underline-offset-4">{project.type === 'ep' ? 'EP' : project.type}</button>
              <span aria-hidden className="label !text-[var(--faint)]">·</span>
              <input aria-label="Artist" className="label [field-sizing:content] bg-transparent outline-none focus:!text-[var(--text)] min-w-0 placeholder:text-[var(--muted)] max-sm:!text-[16px] max-sm:!normal-case max-sm:!tracking-normal" value={project.artist} placeholder="Add artist" size={Math.max((project.artist || 'Add artist').length + 3, 6)}
                onChange={(e) => updateProject(project.id, { artist: e.target.value })} />
              {project.releaseUrl && !done && <>
                <span aria-hidden className="label !text-[var(--faint)]">·</span>
                <a href={project.releaseUrl} target="_blank" rel="noreferrer" data-tip={project.releaseUrl}
                  className="label shrink-0 inline-flex items-center gap-0.5 hover:!text-[var(--text)]">Listen<ArrowUpRight size={11} strokeWidth={2} aria-hidden /></a>
              </>}
            </div>
            <input aria-label="Project title" className="bg-transparent text-[clamp(1.6rem,1.1rem+1.8vw,2.15rem)] leading-tight font-semibold tracking-tight outline-none w-full" value={project.title}
              onChange={(e) => updateProject(project.id, { title: e.target.value })} />
          </div>
          </div>

          {done ? (
            /* the finish line: one unit in place of the stats, meter and 100% */
            <div className={`done-banner ${celebrate ? 'done-banner-pop' : ''} w-full sm:w-auto sm:self-start xl:self-auto xl:shrink-0 rounded-lg border pl-5 pr-4 py-3.5 flex items-center gap-x-8 gap-y-3`}>
              <div className="flex flex-col gap-1.5">
                <span className="label !text-[var(--text)]/75">{project.songs.length} {project.songs.length === 1 ? 'song' : 'songs'} mastered</span>
                <span className="flex items-center gap-1.5 text-[30px] font-semibold tracking-tight leading-none text-[var(--ok-text)]">
                  <Check size={24} strokeWidth={3} aria-hidden />Done
                </span>
              </div>
              {project.releaseUrl ? (
                <a href={project.releaseUrl} target="_blank" rel="noreferrer"
                  className="hit ml-auto h-8 pl-3.5 pr-3 rounded-md flex items-center gap-1.5 text-[13px] font-medium bg-[var(--text)] text-[var(--bg)] hover:opacity-90 shadow-[var(--shadow-bevel)]">
                  Listen<ArrowUpRight size={15} strokeWidth={2} aria-hidden />
                </a>
              ) : (
                <button onClick={() => setSettingsOpen('release')}
                  className="hit ml-auto h-8 px-3 rounded-md flex items-center gap-1.5 text-[13px] border border-[var(--line-2)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--muted)]">
                  <Plus size={14} strokeWidth={2} aria-hidden />Add release link
                </button>
              )}
            </div>
          ) : (
          <div className="flex flex-wrap items-end gap-x-8 gap-y-4 xl:shrink-0">
            {/* one stat per phase: green when every song has finished it, amber for the phase the record is in */}
            {summary.map(({ phase, tally: pt, finished }) => {
              const n = project.songs.length
              const all = n > 0 && finished === n
              const now = status.phase?.kind === phase.kind
              return (
                <Stat key={phase.kind} label={phase.did} color={all ? 'var(--led-green)' : now ? 'var(--led-amber)' : undefined}
                  value={phase.kind === 'part' ? pct(pt.percent) : `${finished}/${n}`}
                  tip={phase.kind === 'part' ? `${finished} of ${n} songs fully tracked` : `${finished} of ${n} songs ${phase.did.toLowerCase()}`} />
              )
            })}
            <div className="w-full sm:w-72">
              <div className="flex items-baseline justify-between mb-2">
                <span className="label">Overall</span>
                <span className="font-mono text-[34px] leading-none font-medium tabular-nums">{Math.round(total.percent * 100)}<span className="text-[var(--muted)] text-lg">%</span></span>
              </div>
              <Meter t={total} segments={32} height={12} />
            </div>
          </div>
          )}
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
      <div id="main" role="main" tabIndex={-1} className="outline-none flex-1 min-h-0 overflow-auto px-3 md:px-8 py-4 md:py-6">
        <div ref={tableRef} onMouseLeave={() => setHovering(false)} className={`relative inline-block min-w-fit ${whiteboard ? 'whiteboard block w-full rounded-lg p-5 shadow-[var(--wb-shadow)] border-[10px] border-[var(--wb-frame)]' : 'panel rounded-xl block w-full ![background:var(--panel)]'}`}>
          {/* where a dragged column will land: a line down the whole table */}
          {colDrop && (
            <span className="absolute top-2 bottom-2 w-[2px] -ml-px z-[6] pointer-events-none rounded-full"
              style={{ left: colDrop.x, background: whiteboard ? 'var(--wb-blue)' : project.accent || 'var(--text)', boxShadow: whiteboard || !project.accent ? undefined : `0 0 8px ${project.accent}` }} />
          )}
          {/* section labels */}
          {!whiteboard && (
            <div className="grid border-b border-[var(--line)]" style={{ gridTemplateColumns: gridTemplate }}>
              <div className="sticky left-0 z-[5] bg-[var(--rail)] border-r border-[var(--line)] rounded-tl-xl grid items-center py-3" style={{ gridColumn: '1 / span 2', gridTemplateColumns: `1fr ${progW}px` }}>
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
            <div role="columnheader" style={{ gridColumn: '1 / span 2' }} className={whiteboard ? 'font-marker text-[var(--wb-ink)]/65 px-3 flex items-end pb-2' : 'sticky left-0 z-[5] bg-[var(--rail)] border-r border-[var(--line)]'}>{whiteboard ? 'SONG' : <span className="sr-only">Song</span>}</div>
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
                <div role="rowheader" style={{ gridColumn: '1 / span 2' }} className={`grid grid-cols-[minmax(0,1fr)] min-w-0 ${whiteboard ? '' : 'sticky left-0 z-[5]'}`}>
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
                      onPointerDown={(e) => {
                        if (e.pointerType !== 'touch') return
                        const { clientX: x, clientY: y } = e
                        cellHold.start(x, y, () => openCellMenu(r, ci, x, y))
                      }}
                      onPointerMove={(e) => cellHold.move(e.clientX, e.clientY)}
                      onPointerUp={() => { if (cellHold.end()) swallowTap() }}
                      onPointerCancel={() => cellHold.end()}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        // Android sends contextmenu on a long-press too: one menu, and no tap after it
                        if (cellHold.pending) { cellHold.end(); swallowTap() }
                        openCellMenu(r, ci, e.clientX, e.clientY)
                      }}>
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
      <footer className="relative px-4 md:px-8 py-2.5 border-t border-[var(--line)] bg-[var(--inset)] flex flex-wrap items-center gap-x-6 gap-y-2">
        <LegendItem state="done" label="Done" />
        <LegendItem state="progress" label="In progress" />
        <LegendItem state="next" label="Next up" />
        <LegendItem state="na" label="N/A" />
        <span className="flex items-center gap-2 label !text-[10px] whitespace-nowrap" data-tip="A phase opens once the one before it is done">
          <span className="w-3 grid place-items-center opacity-35"><Led state="next" animate={false} /></span>Waiting
        </span>
        <div className="ml-auto hidden md:flex items-center gap-5 whitespace-nowrap text-[11.5px] text-[var(--muted)]">
          <div className="hidden xl:flex items-center gap-5">
            {([['Click', 'cycle'], ['Drag', 'select'], ['Right-click', 'menu']] as const).map(([what, does]) => (
              <span key={what}><span className="text-[var(--text)]/85">{what}</span> {does}</span>
            ))}
            <span className="h-3 w-px bg-[var(--line-2)]" />
            {([[['1', '2', '3', '0'], 'set'], [['/'], 'filter'], [['n'], 'note']] as const).map(([keys, does]) => (
              <span key={does} className="flex items-center gap-1.5">
                <span className="flex gap-0.5">{keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>{does}
              </span>
            ))}
          </div>
          <button onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}
            className={`flex items-center gap-1.5 -mx-2 px-2 py-1 rounded-md ${showHelp ? 'bg-[var(--panel-2)] text-[var(--text)]' : 'hover:text-[var(--text)] hover:bg-[var(--hover-2)]'}`}>
            <kbd>?</kbd>All keys
          </button>
          {/* the plugins' quiet sign-off */}
          <span className="h-3 w-px bg-[var(--line-2)]" aria-hidden />
          <Wordmark className="h-6 text-[var(--logo)]" />
        </div>
        {showHelp && <HelpPanel onClose={() => setShowHelp(false)} />}
      </footer>

    </div>

      {addingColumn && <AddColumnDialog project={project} onClose={() => setAddingColumn(false)} />}

      {settingsOpen && <ProjectSettingsDialog project={project} focus={settingsOpen === 'release' ? 'release' : undefined} onClose={() => setSettingsOpen(false)} />}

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

      {/* changes made from the keyboard or the cell menu; the alternating space makes a repeat read again */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">{said.text}{said.n % 2 ? '\u00a0' : ''}</div>

    </div>
  )
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))


function Stat({ label, value, color, tip }: { label: string; value: number | string; color?: string; tip?: string }) {
  return (
    <div className="flex flex-col gap-1.5" data-tip={tip}>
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

function ColumnHeader({ col, whiteboard, active, hot, renaming, canLeft, canRight, onFilter, onRename, onStartRename, onMove, onDelete }: {
  col: Column; whiteboard: boolean; active: boolean; hot: boolean; renaming: boolean
  /** Whether the column has a neighbour in its own section on that side (columns only move within their section). */
  canLeft: boolean; canRight: boolean
  onFilter: () => void; onRename: (n: string) => void; onStartRename: () => void; onMove: (d: number) => void; onDelete: () => void
}) {
  if (renaming) {
    return <div className={`${whiteboard ? 'h-32' : 'h-16'} flex items-end pb-2 px-1`}><InlineInput initial={col.name} onSubmit={onRename} onCancel={() => onRename(col.name)} small /></div>
  }
  return (
    <div className={`group relative ${whiteboard ? 'h-32' : 'h-16'} ${!whiteboard && hot ? 'bg-[var(--hover)]' : ''}`}>
      <button onClick={onFilter} onDoubleClick={onStartRename} data-tip="Click: songs still needing this · Drag: reorder · Double-click: rename"
        className={whiteboard
          ? `absolute bottom-2 left-1/2 origin-bottom-left -rotate-[58deg] whitespace-nowrap font-marker text-[15px] uppercase ${active ? 'text-[var(--wb-active)]' : hot ? 'text-[var(--wb-blue)]' : 'text-[var(--wb-ink)]/80'}`
          : `absolute inset-0 flex items-end justify-center pb-3 select-none active:cursor-grabbing`}>
        {whiteboard ? col.name : (
          <span className={`font-mono text-[11.5px] leading-[1.25] uppercase tracking-[0.08em] text-center px-1 transition-colors ${active ? 'text-[var(--warn-text)]' : hot ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}>
            {col.name}
          </span>
        )}
      </button>
      <div data-col-tools className={`absolute top-0.5 inset-x-0 hidden group-hover:flex justify-center gap-1 text-[9px] ${whiteboard ? 'text-[var(--wb-ink)]/60' : 'text-[var(--muted)]'}`}>
        {canLeft && <button className="p-0.5 rounded hover:text-[var(--text)]" data-tip="Move left" aria-label="Move column left" onClick={() => onMove(-1)}><ChevronLeft size={12} strokeWidth={2} /></button>}
        <button className="p-0.5 rounded hover:text-[var(--text)]" data-tip="Rename" aria-label={`Rename ${col.name}`} onClick={onStartRename}><Pencil size={11} strokeWidth={2} /></button>
        <button className="p-0.5 rounded hover:text-[var(--danger-text)]" data-tip="Delete column" aria-label="Delete column" onClick={onDelete}><X size={12} strokeWidth={2} /></button>
        {canRight && <button className="p-0.5 rounded hover:text-[var(--text)]" data-tip="Move right" aria-label="Move column right" onClick={() => onMove(1)}><ChevronRight size={12} strokeWidth={2} /></button>}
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
      className={`field ${small ? '!px-1.5 !py-1 !text-xs' : ''}`} />
  )
}

function NoteEditor({ title, initial, onSave, onCancel }: { title: string; initial: string; onSave: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial)
  const trap = useFocusTrap<HTMLDivElement>()
  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay)] grid place-items-center p-4" onMouseDown={onCancel}>
      <div ref={trap} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl bg-[var(--panel)] border border-[var(--line)] shadow-[var(--shadow-pop)] p-6 flex flex-col gap-3 toast-pop">
        <div className="text-sm font-semibold">{title}</div>
        <textarea autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="e.g. redo V2 doubles, needs a warmer tone"
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSave(v) }
            if (e.key === 'Escape') onCancel()
          }}
          className="field h-28 resize-none" />
        <div className="text-xs text-[var(--muted)]"><kbd>Enter</kbd> save · <kbd>Shift</kbd>+<kbd>Enter</kbd> newline · <kbd>Esc</kbd> cancel</div>
      </div>
    </div>
  )
}

function HelpPanel({ onClose }: { onClose: () => void }) {
  const mouse: [string, string][] = [
    ['Click', 'Cycle Next → In progress → Done'],
    ['Drag / Shift-click', 'Select a range'],
    ['Alt-click', 'Toggle N/A'],
    ['Right-click / hold', 'Cell menu: state, N/A, note'],
    ['Drag song name', 'Reorder songs'],
    ['Drag column name', 'Reorder columns'],
  ]
  const keys: [string[], string][] = [
    [['←', '↑', '→', '↓'], 'Move cursor (Shift selects)'],
    [['h', 'j', 'k', 'l'], 'Move cursor, Vim-style'],
    [['1', '2', '3', '0'], 'Next / In progress / Done / N/A'],
    [['Space'], 'Cycle the cursor cell'],
    [['n'], 'Note on the cursor cell'],
    [['Enter'], 'Open song'],
    [['L'], 'Lock / unlock song'],
    [['⌥', '↑ ↓'], 'Move song up / down'],
    [['/'], 'Filter to songs still needing this column'],
    [['w'], 'Toggle whiteboard style'],
    [['Esc'], 'Clear selection → filter → back'],
  ]
  const trap = useFocusTrap<HTMLDivElement>()
  return (
    <>
      <div className="fixed inset-0 z-30" onMouseDown={onClose} />
      <div ref={trap} role="dialog" aria-label="Keyboard shortcuts" data-board-keys
        className="absolute right-4 md:right-8 bottom-full mb-2 z-40 w-[400px] max-h-[70vh] overflow-auto rounded-xl bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-semibold">Shortcuts</span>
          <IconButton variant="ghost" label="Close" tipKey="Esc" onClick={onClose}><X size={15} strokeWidth={1.75} /></IconButton>
        </div>
        <div className="label mb-2">Mouse</div>
        <div className="grid grid-cols-[132px_1fr] gap-x-4 gap-y-2 text-[13px] mb-5">
          {mouse.map(([k, d]) => <HelpRow key={k} keys={<span className="text-[var(--muted)]">{k}</span>} does={d} />)}
        </div>
        <div className="label mb-2">Keyboard</div>
        <div className="grid grid-cols-[132px_1fr] gap-x-4 gap-y-2 text-[13px]">
          {keys.map(([k, d]) => <HelpRow key={d} keys={<span className="flex flex-wrap gap-0.5">{k.map((x) => <kbd key={x}>{x}</kbd>)}</span>} does={d} />)}
        </div>
      </div>
    </>
  )
}

function HelpRow({ keys, does }: { keys: React.ReactNode; does: string }) {
  return <><div className="flex items-center">{keys}</div><div className="text-[var(--text)]/85">{does}</div></>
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
  const ref = useRef<HTMLDivElement>(null)
  const onKeyDown = useMenuKeys(ref, onClose)
  return (
    <div className="fixed inset-0 z-50" onMouseDown={onClose} onContextMenu={(e) => {
      e.preventDefault()
      // a touch long-press that opened this menu can send its own contextmenu here: keep the menu
      if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') onClose()
    }}>
      <div ref={ref} role="menu" aria-label="Cell" data-board-keys onKeyDown={onKeyDown} onMouseDown={(e) => e.stopPropagation()}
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
              {on ? <Check size={14} strokeWidth={2.25} className="text-[var(--ok-text)]" aria-label="Current" /> : <kbd>{it.key}</kbd>}
            </button>
          )
        })}
        {count === 1 && (
          <>
            <div className="my-1.5 border-t border-[var(--line)]" />
            <button role="menuitem" onClick={onNote}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-left text-[13.5px] text-[var(--text)]/85 hover:bg-[var(--hover-2)]">
              <span className="w-4 grid place-items-center text-[var(--muted)]"><Pencil size={13} strokeWidth={1.75} /></span>
              <span className="flex-1">{hasNote ? 'Edit note…' : 'Add note…'}</span>
              <kbd>n</kbd>
            </button>
          </>
        )}
      </div>
    </div>
  )
}
