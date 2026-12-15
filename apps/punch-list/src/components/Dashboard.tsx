import { ToolSwitcher } from '@harbingers/ui'
import { Check, Image, LayoutGrid, Plus, Rows3, SlidersHorizontal } from 'lucide-react'
import { Menu, MenuGroup, MenuRadio } from './Menu'
import { Fragment, useState } from 'react'
import { useStore } from '../store'
import { lastActive, poolTally, projectDone, projectStatus, projectTally, projectYear, type Tally } from '../progress'
import { Meter } from './ProgressBar'
import { LedMatrix } from './LedMatrix'
import { NewProjectDialog } from './NewProjectDialog'
import { navigate } from '../App'
import type { DashboardGroup, DashboardSort, Project } from '../types'
import { ThemeToggle } from './ThemeToggle'
import { DataMenu } from './DataMenu'
import { setExamples } from './examples'
import { SYNC_ON } from '../sync'
import { SyncStatus } from './SyncStatus'
import { LocalChip } from './LocalNotice'
import { Cover } from './Cover'

const SORTS: { v: DashboardSort; label: string; short: string }[] = [
  { v: 'recent', label: 'Recently worked on', short: 'Recent' },
  { v: 'az', label: 'A–Z', short: 'A–Z' },
  { v: 'year', label: 'Year, newest first', short: 'Year' },
  { v: 'left', label: 'Most left to do', short: 'Most left' },
  { v: 'done', label: 'Closest to done', short: 'Nearly done' },
]

/** The saved view, with the old single "By artist" sort read as grouped + recent. */
function useArrangement() {
  const saved = useStore((s) => s.settings.dashboardSort)
  const savedGroup = useStore((s) => s.settings.dashboardGroup)
  const group: DashboardGroup = savedGroup ?? (saved && saved !== 'artist' ? 'none' : 'artist')
  const sort: DashboardSort = !saved || saved === 'artist' ? 'recent' : saved
  return { group, sort }
}

/**
 * The home list in the chosen order: sections per artist (A–Z, "No artist"
 * last) with the sort applied inside each, or one sorted list.
 */
function arrange(projects: Project[], group: DashboardGroup, sort: DashboardSort, w: number): ArtistGroup[] {
  const pct = new Map(projects.map((p) => [p.id, projectTally(p, w).percent]))
  const byTitle = (a: Project, b: Project) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true })
  const cmp: (a: Project, b: Project) => number =
    sort === 'az' ? byTitle
      : sort === 'recent' ? (a, b) => lastActive(b) - lastActive(a) || byTitle(a, b)
      : sort === 'year' ? (a, b) => projectYear(b) - projectYear(a) || byTitle(a, b)
      : sort === 'left' ? (a, b) => pct.get(a.id)! - pct.get(b.id)! || byTitle(a, b)
      : (a, b) => pct.get(b.id)! - pct.get(a.id)! || byTitle(a, b)
  const groups = group === 'artist' ? groupByArtist(projects) : [{ key: 'all', name: '', projects }]
  return groups.map((g) => ({ ...g, projects: [...g.projects].sort(cmp) }))
}

const STATUS_ICON = <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden>{[2, 6.5, 11].flatMap((y) => [2, 6.5, 11].map((x) => <circle key={`${x}${y}`} cx={x + 1.5} cy={y + 1.5} r="1.6" />))}</svg>

/**
 * One "View" menu for the home list: what each card previews, how the cards
 * are laid out, and what order they're in. Set-and-forget choices live here so
 * the toolbar stays quiet; the sort, the one you change most, shows on the button.
 * It stays open while you choose, so you can watch the list change behind it.
 */
function ViewMenu() {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const preview = settings.dashboardPreview ?? 'status'
  const layout = settings.dashboardView ?? 'rows'
  const { group, sort } = useArrangement()
  const sortShort = SORTS.find((o) => o.v === sort)!.short
  return (
    <Menu label="View" align="left" width="w-56" icon={<SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden />} text={group === 'artist' ? `Artist, ${sortShort}` : sortShort}>
      {() => <>
        <MenuGroup label="Show">
          <MenuRadio checked={preview === 'status'} onClick={() => updateSettings({ dashboardPreview: 'status' })}>{STATUS_ICON}Status</MenuRadio>
          <MenuRadio checked={preview === 'artwork'} onClick={() => updateSettings({ dashboardPreview: 'artwork' })}><Image size={14} strokeWidth={1.75} aria-hidden />Artwork</MenuRadio>
        </MenuGroup>
        <MenuGroup label="Layout">
          <MenuRadio checked={layout === 'rows'} onClick={() => updateSettings({ dashboardView: 'rows' })}><Rows3 size={14} strokeWidth={1.75} aria-hidden />Rows</MenuRadio>
          <MenuRadio checked={layout === 'tiles'} onClick={() => updateSettings({ dashboardView: 'tiles' })}><LayoutGrid size={14} strokeWidth={1.75} aria-hidden />Tiles</MenuRadio>
        </MenuGroup>
        <MenuGroup label="Group">
          <MenuRadio checked={group === 'artist'} onClick={() => updateSettings({ dashboardGroup: 'artist', dashboardSort: sort })}>By artist</MenuRadio>
          <MenuRadio checked={group === 'none'} onClick={() => updateSettings({ dashboardGroup: 'none', dashboardSort: sort })}>None</MenuRadio>
        </MenuGroup>
        <MenuGroup label={group === 'artist' ? 'Sort within artist' : 'Sort'}>
          {SORTS.map((o) => <MenuRadio key={o.v} checked={sort === o.v} onClick={() => updateSettings({ dashboardGroup: group, dashboardSort: o.v })}>{o.label}</MenuRadio>)}
        </MenuGroup>
      </>}
    </Menu>
  )
}

const TYPE_LABEL = { single: 'Single', ep: 'EP', album: 'Album' }

interface ArtistGroup { key: string; name: string; projects: Project[] }

/**
 * Projects by artist. Names match
 * ignoring case and spacing; the group shows the most-used spelling.
 */
function groupByArtist(projects: Project[]): ArtistGroup[] {
  const groups = new Map<string, ArtistGroup & { spellings: Map<string, number> }>()
  for (const p of projects) {
    const name = p.artist.trim().replace(/\s+/g, ' ')
    const key = name.toLowerCase()
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { key, name, projects: [], spellings: new Map() }))
    g.projects.push(p)
    g.spellings.set(name, (g.spellings.get(name) ?? 0) + 1)
  }
  const out = [...groups.values()].map(({ spellings, ...g }) => ({
    ...g, name: [...spellings].sort((a, b) => b[1] - a[1])[0][0] || 'No artist',
  }))
  // artists A–Z, so each one stays put whatever the sort; projects with no artist go last
  const named = out.filter((g) => g.key).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }))
  return [...named, ...out.filter((g) => !g.key)]
}

/**
 * The right side of a card: small details on top, the big figure underneath,
 * so it reads like the label-over-title on the left. A finished record drops
 * the counts and meter: there's nothing left to measure.
 */
function Summary({ p, t, size, segments, className = '', doneAlign = 'items-end', lineHeight }: { p: Project; t: Tally; size: number; segments: number; className?: string; doneAlign?: string; lineHeight: number }) {
  // the big line is as tall as the title beside it, so the two columns stack line for line
  if (projectDone(p)) {
    const n = p.songs.length
    return (
      <div className={`flex flex-col gap-2 ${doneAlign} ${className}`}>
        <span className="label">{n} {n === 1 ? 'song' : 'songs'} mastered</span>
        <span className="flex items-center gap-1.5 font-semibold tracking-tight leading-none text-[var(--ok-text)]" style={{ fontSize: size, minHeight: lineHeight }}>
          <Check size={Math.round(size * 0.8)} strokeWidth={3} aria-hidden />Done
        </span>
      </div>
    )
  }
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="label flex items-center gap-3 tabular-nums">
        <span data-tip="Done" className="flex items-center gap-1.5"><Dot color="var(--ok-text)" />{t.done}</span>
        <span data-tip="In progress" className="flex items-center gap-1.5"><Dot color="var(--warn-text)" />{t.progress}</span>
        <PhaseTag p={p} />
      </div>
      <div className="flex items-center gap-3" style={{ minHeight: lineHeight }}>
        <span className="flex-1 min-w-0"><Meter t={t} segments={segments} height={Math.round(size / 2.2)} /></span>
        <span className="font-mono leading-none tabular-nums" style={{ fontSize: size }}>{Math.round(t.percent * 100)}<span className="text-[var(--muted)]" style={{ fontSize: Math.round(size * 0.55) }}>%</span></span>
      </div>
    </div>
  )
}

const Dot = ({ color }: { color: string }) => <span aria-hidden className="size-1.5 rounded-full shrink-0" style={{ background: color }} />

/** Where a record is: the phase its least-advanced song is in, or Done. */
function PhaseTag({ p }: { p: Project }) {
  const { phase, finished, total } = projectStatus(p)
  if (!phase) return <span className="inline-flex items-center gap-1 font-semibold text-[var(--ok-text)]"><Check size={12} strokeWidth={3} aria-hidden />DONE</span>
  return (
    <span data-tip={`${finished} of ${total} ${total === 1 ? 'song' : 'songs'} past ${phase.name.toLowerCase()}`} className="uppercase">
      {phase.doing} <span className="text-[var(--text)]/85">{finished}/{total}</span>
    </span>
  )
}

function ArtistHeader({ g }: { g: ArtistGroup }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const t = poolTally(g.projects, w)
  return (
    <div className="flex items-baseline gap-3 mb-4">
      <h2 className={`text-[22px] leading-none font-semibold tracking-tight ${g.key ? '' : 'text-[var(--muted)] italic font-normal'}`}>{g.name}</h2>
      <span className="label">{g.projects.length} {g.projects.length === 1 ? 'project' : 'projects'}</span>
      <span aria-hidden className="label header-rule flex-1">&nbsp;</span>
      <span className="label tabular-nums">{Math.round(t.percent * 100)}%</span>
    </div>
  )
}

const usePreview = () => useStore((s) => s.settings.dashboardPreview ?? 'status')

function ProjectTile({ p, grouped }: { p: Project; grouped: boolean }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const preview = usePreview()
  const t = projectTally(p, w)
  return (
    <button onClick={() => navigate(`/p/${p.id}`)}
      className="group panel rounded-xl text-left text-[var(--text)] w-full flex flex-col gap-4 p-5 pt-6 card-lift relative overflow-hidden">
      {/* the color stripe stands in for a picture; with artwork showing it's redundant */}
      {preview !== 'artwork' && p.accent && <span className="absolute top-0 inset-x-0 h-[3px]" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} />}
      <div className="min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="label">{TYPE_LABEL[p.type]}</span>
          {p.year && <><span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label tabular-nums">{p.year}</span></>}
          <span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label">{p.songs.length} {p.songs.length === 1 ? 'song' : 'songs'}</span>
        </div>
        <div data-tip-overflow className="text-[19px] font-semibold tracking-tight leading-snug truncate">{p.title}</div>
        {p.artist && !grouped && <div data-tip-overflow className="text-[13px] text-[var(--muted)] truncate">{p.artist}</div>}
      </div>
      {preview === 'artwork' ? <Cover project={p} className="w-full" /> : (
        <div className="rounded-md bg-[var(--inset)] border border-[var(--line)] p-3 shadow-[var(--shadow-inset)] grid place-items-center min-h-[92px]">
          {p.songs.length ? <LedMatrix project={p} dot={7} gap={3} maxWidth={240} /> : <span className="label !text-[var(--muted)]">No songs yet</span>}
        </div>
      )}
      <Summary p={p} t={t} size={19} segments={16} className="mt-auto" lineHeight={26} />
    </button>
  )
}

function ProjectRow({ p, grouped }: { p: Project; grouped: boolean }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const preview = usePreview()
  const t = projectTally(p, w)
  return (
    <button onClick={() => navigate(`/p/${p.id}`)}
      className={`group panel rounded-xl text-left text-[var(--text)] w-full grid grid-cols-1 sm:grid-cols-[auto_1fr_auto] items-center gap-4 sm:gap-8 px-5 sm:px-6 ${preview === 'artwork' ? 'py-4' : 'py-5'} card-lift relative overflow-hidden`}>
      {preview !== 'artwork' && p.accent && <span className="absolute left-0 inset-y-0 w-[3px]" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} />}
      {/* fixed width, so every title starts at the same place whatever the column count */}
      {preview === 'artwork' ? <Cover project={p} size={72} className="hidden sm:grid" /> : <div className="hidden sm:grid w-[168px] min-h-[46px] rounded-md bg-[var(--inset)] border border-[var(--line)] p-3 shadow-[var(--shadow-inset)] place-items-center">
        {p.songs.length ? <LedMatrix project={p} dot={7} gap={3} maxWidth={142} /> : <span className="label !text-[9.5px] !text-[var(--muted)]">No songs yet</span>}
      </div>}
      <div className="min-w-0 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="label">{TYPE_LABEL[p.type]}</span>
          {p.artist && !grouped && <><span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label">{p.artist}</span></>}
          {p.year && <><span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label tabular-nums">{p.year}</span></>}
          <span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label">{p.songs.length} {p.songs.length === 1 ? 'song' : 'songs'}</span>
        </div>
        <div data-tip-overflow className="text-[22px] font-semibold tracking-tight truncate">{p.title}</div>
      </div>
      <Summary p={p} t={t} size={22} segments={18} className="w-full sm:w-72" lineHeight={33} doneAlign="items-start sm:items-end" />
    </button>
  )
}

export function Dashboard() {
  const projects = useStore((s) => s.projects)
  const view = useStore((s) => s.settings.dashboardView ?? 'rows')
  const w = useStore((s) => s.settings.inProgressWeight)
  const [creating, setCreating] = useState(false)
  const t = poolTally(projects, w)
  const { group, sort } = useArrangement()
  const groups = arrange(projects, group, sort, w)
  // sections only once there's more than one artist
  const grouped = groups.length > 1
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
      {/* app bar: who this is + app-level utilities, kept quiet and out of the content's way */}
      <div className="flex items-center justify-between h-9">
        {/* the suite's mark, which also switches between the Harbingers tools; the tool's name is the page headline */}
        <ToolSwitcher current="punch-list" />
        <div className="flex items-center gap-2">
          <SyncStatus />
          <LocalChip />
          <ThemeToggle />
          <DataMenu />
        </div>
      </div>

      <main id="main" tabIndex={-1} className="outline-none">
      {/* hero: the headline and the one number that sums it up */}
      {/* a 2×2 grid, so the big type shares one baseline (title | %) and the
          small print shares the next row (counts | meter). Stacks on phones. */}
      <header className="enter mt-12 sm:mt-16 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_18rem] md:gap-x-8 items-baseline">
        <h1 className="md:order-1 text-[clamp(2rem,1.2rem+3vw,2.75rem)] leading-[1.05] font-semibold tracking-tight">Punch List</h1>
        {/* no counts or meter until there's a project: "0 projects · 0 songs…" says nothing */}
        {projects.length > 0 && <>
          <p className="md:order-3 mt-3 font-mono text-[12px] text-[var(--muted)] tabular-nums self-center">
            {/* each count stays whole when the line wraps */}
            {[`${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`, `${projects.reduce((n, p) => n + p.songs.length, 0)} songs`, `${t.done} parts done`, `${t.applicable - t.done - t.progress} to go`]
              .map((x, i, all) => <Fragment key={i}><span className="whitespace-nowrap">{x}{i < all.length - 1 && ' ·'}</span>{' '}</Fragment>)}
          </p>
          <div className="md:order-2 mt-8 md:mt-0 flex items-baseline justify-between">
            <span className="label">Overall</span>
            {/* the title's size × 0.96: JetBrains Mono digits stand ~4% taller than
                Space Grotesk caps, so this puts tops and baselines on the same lines */}
            <span className="font-mono text-[clamp(1.92rem,1.152rem+2.88vw,2.64rem)] leading-[1.05] font-medium tabular-nums tracking-tight">{Math.round(t.percent * 100)}<span className="text-lg text-[var(--muted)]">%</span></span>
          </div>
          <div className="md:order-4 mt-2.5 md:mt-3 self-center"><Meter t={t} segments={32} height={12} /></div>
        </>}
      </header>

      {/* list toolbar: the top of the list, set apart from the hero by space alone.
          View (preview, layout, sort) is one quiet menu opposite New project */}
      <div className="mt-14 sm:mt-16 mb-6 flex items-center justify-between gap-2">
        {projects.length > 0 ? (
          <ViewMenu />
        ) : <span />}
        <button onClick={() => setCreating(true)}
          className="hit h-8 pl-3 pr-4 shrink-0 whitespace-nowrap rounded-md flex items-center gap-2 text-[13px] font-medium bg-[var(--text)] text-[var(--bg)] hover:opacity-90 shadow-[var(--shadow-bevel)]">
          <Plus size={15} strokeWidth={2} />New project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="enter flex flex-col items-center gap-5 text-center px-6 py-20 sm:py-24 border border-dashed border-[var(--line)] rounded-xl">
          <div className="flex flex-col gap-1.5 max-w-sm">
            <h2 className="text-lg font-semibold tracking-tight">No projects yet</h2>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              {SYNC_ON
                ? 'Start one with New project.'
                : 'Start one with New project, or load a few real Harbingers releases to see how a board fills in.'}
            </p>
          </div>
          {!SYNC_ON && (
            <button onClick={() => setExamples(true)}
              className="hit h-9 px-4 rounded-md text-sm font-medium border border-[var(--line-2)] text-[var(--text)] hover:bg-[var(--hover-2)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
              Load example projects
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-14">
            {groups.map((g, gi) => (
              <section key={g.key} aria-label={grouped ? g.name : undefined} className="enter" style={{ '--i': gi + 1 } as React.CSSProperties}>
                {grouped && <ArtistHeader g={g} />}
                {view === 'tiles' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {g.projects.map((p) => <ProjectTile key={p.id} p={p} grouped={grouped} />)}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {g.projects.map((p) => <ProjectRow key={p.id} p={p} grouped={grouped} />)}
                  </div>
                )}
              </section>
            ))}
          </div>
        </>
      )}
      </main>
      <footer className="mt-20 pt-6 border-t border-[var(--line)] flex justify-center">
        <span className="label !normal-case !tracking-normal !text-[12px] !text-[var(--muted)]">
          Built by{' '}
          <a href="https://weareharbingers.com" target="_blank" rel="noopener noreferrer"
            className="text-[var(--muted)] hover:text-[var(--text)] underline decoration-[var(--line-2)] underline-offset-4">weareharbingers.com</a>
        </span>
      </footer>
      {creating && <NewProjectDialog onClose={() => setCreating(false)} />}
    </div>
  )
}
