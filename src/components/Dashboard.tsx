import { Wordmark } from './Wordmark'
import { ArrowDownUp, Image, LayoutGrid, Plus, Rows3 } from 'lucide-react'
import { Menu, MenuRadio } from './Menu'
import { useState } from 'react'
import { useStore } from '../store'
import { projectTally, partsComplete, songStates, tally } from '../progress'
import { Meter } from './ProgressBar'
import { LedMatrix } from './LedMatrix'
import { NewProjectDialog } from './NewProjectDialog'
import { navigate } from '../App'
import type { DashboardSort, Project } from '../types'
import { ThemeToggle } from './ThemeToggle'
import { DataMenu } from './DataMenu'
import { SyncStatus } from './SyncStatus'
import { Cover } from './Cover'

const SORTS: { v: DashboardSort; label: string }[] = [
  { v: 'artist', label: 'By artist' },
  { v: 'left', label: 'Most left to do' },
  { v: 'done', label: 'Closest to done' },
  { v: 'az', label: 'A–Z' },
]

/**
 * The home list in the chosen order. "By artist" keeps creation order inside
 * each artist; the others are one flat list.
 */
function arrange(projects: Project[], sort: DashboardSort, w: number): ArtistGroup[] {
  if (sort === 'artist') return groupByArtist(projects)
  const pct = new Map(projects.map((p) => [p.id, projectTally(p, w).percent]))
  const byTitle = (a: Project, b: Project) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true })
  const sorted = [...projects].sort(
    sort === 'az' ? byTitle
      : sort === 'left' ? (a, b) => pct.get(a.id)! - pct.get(b.id)! || byTitle(a, b)
      : (a, b) => pct.get(b.id)! - pct.get(a.id)! || byTitle(a, b))
  return [{ key: 'all', name: '', projects: sorted }]
}

function SortMenu() {
  const sort = useStore((s) => s.settings.dashboardSort ?? 'artist')
  const updateSettings = useStore((s) => s.updateSettings)
  return (
    <Menu label="Sort" align="left" width="w-48" icon={<ArrowDownUp size={14} strokeWidth={1.75} aria-hidden />} text={SORTS.find((o) => o.v === sort)!.label}>
      {(close) => SORTS.map((o) => (
        <MenuRadio key={o.v} checked={sort === o.v} onClick={() => { close(); updateSettings({ dashboardSort: o.v }) }}>{o.label}</MenuRadio>
      ))}
    </Menu>
  )
}

const TYPE_LABEL = { single: 'Single', ep: 'EP', album: 'Album' }

interface ArtistGroup { key: string; name: string; projects: Project[] }

/**
 * Projects by artist, in the order each artist first appears. Names match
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
  // projects with no artist go last
  return [...out.filter((g) => g.key), ...out.filter((g) => !g.key)]
}

function ArtistHeader({ g }: { g: ArtistGroup }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const t = tally(g.projects.flatMap((p) => p.songs.flatMap((s) => songStates(p, s))), w)
  return (
    <div className="flex items-baseline gap-3 mb-4">
      <h2 className={`text-[22px] leading-none font-semibold tracking-tight ${g.key ? '' : 'text-[var(--muted)] italic font-normal'}`}>{g.name}</h2>
      <span className="label">{g.projects.length} {g.projects.length === 1 ? 'project' : 'projects'}</span>
      <span className="flex-1 h-px self-center bg-[var(--line-2)]" />
      <span className="label tabular-nums">{Math.round(t.percent * 100)}%</span>
    </div>
  )
}

const usePreview = () => useStore((s) => s.settings.dashboardPreview ?? 'status')

function ProjectTile({ p, grouped }: { p: Project; grouped: boolean }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const preview = usePreview()
  const t = projectTally(p, w)
  const ready = p.songs.filter((s) => partsComplete(p, s)).length
  return (
    <button onClick={() => navigate(`/p/${p.id}`)}
      className="group panel rounded-xl text-left text-[var(--text)] w-full flex flex-col gap-4 p-5 pt-6 card-lift relative overflow-hidden">
      {/* the colour stripe stands in for a picture; with artwork showing it's redundant */}
      {preview !== 'artwork' && <span className="absolute top-0 inset-x-0 h-[3px]" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} />}
      <div className="min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="label">{TYPE_LABEL[p.type]}</span>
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
      <div className="mt-auto flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <div className="flex gap-3 font-mono text-[11px] text-[var(--muted)] tabular-nums">
            <span data-tip="Done"><span className="text-[var(--ok-text)]">●</span> {t.done}</span>
            <span data-tip="In progress"><span className="text-[var(--warn-text)]">●</span> {t.progress}</span>
            <span data-tip="Mix ready">RDY {ready}/{p.songs.length}</span>
          </div>
          <span className="font-mono text-[24px] leading-none tabular-nums">{Math.round(t.percent * 100)}<span className="text-sm text-[var(--muted)]">%</span></span>
        </div>
        <Meter t={t} segments={20} height={8} />
      </div>
    </button>
  )
}

function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; onChange: (v: T) => void
  options: { v: T; label: string; icon: React.ReactNode }[]
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex self-stretch">
      {options.map((o) => (
        <button key={o.v} role="radio" aria-checked={value === o.v} aria-label={o.label} data-tip={`${label}: ${o.label}`} onClick={() => onChange(o.v)}
          className={`hit w-8 grid place-items-center rounded-[5px] ${value === o.v ? 'text-[var(--text)] bg-[var(--panel-2)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>
          {o.icon}
        </button>
      ))}
    </div>
  )
}

function ViewToggle() {
  const view = useStore((s) => s.settings.dashboardView ?? 'rows')
  const updateSettings = useStore((s) => s.updateSettings)
  return <Segmented label="Layout" value={view} onChange={(v) => updateSettings({ dashboardView: v })} options={[
    { v: 'rows', label: 'Rows', icon: <Rows3 size={14} strokeWidth={1.75} /> },
    { v: 'tiles', label: 'Tiles', icon: <LayoutGrid size={14} strokeWidth={1.75} /> },
  ]} />
}

function PreviewToggle() {
  const preview = usePreview()
  const updateSettings = useStore((s) => s.updateSettings)
  return <Segmented label="Preview" value={preview} onChange={(v) => updateSettings({ dashboardPreview: v })} options={[
    { v: 'status', label: 'Status', icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">{[2, 6.5, 11].flatMap((y) => [2, 6.5, 11].map((x) => <circle key={`${x}${y}`} cx={x + 1.5} cy={y + 1.5} r="1.6" />))}</svg> },
    { v: 'artwork', label: 'Artwork', icon: <Image size={14} strokeWidth={1.75} /> },
  ]} />
}

function ProjectRow({ p, grouped }: { p: Project; grouped: boolean }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const preview = usePreview()
  const t = projectTally(p, w)
  const ready = p.songs.filter((s) => partsComplete(p, s)).length
  return (
    <button onClick={() => navigate(`/p/${p.id}`)}
      className={`group panel rounded-xl text-left text-[var(--text)] w-full grid grid-cols-1 sm:grid-cols-[auto_1fr_auto] items-center gap-4 sm:gap-8 px-5 sm:px-6 ${preview === 'artwork' ? 'py-4' : 'py-5'} card-lift relative overflow-hidden`}>
      {preview !== 'artwork' && <span className="absolute left-0 inset-y-0 w-[3px]" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} />}
      {/* fixed width, so every title starts at the same place whatever the column count */}
      {preview === 'artwork' ? <Cover project={p} size={72} className="hidden sm:block" /> : <div className="hidden sm:grid w-[168px] min-h-[46px] rounded-md bg-[var(--inset)] border border-[var(--line)] p-3 shadow-[var(--shadow-inset)] place-items-center">
        {p.songs.length ? <LedMatrix project={p} dot={7} gap={3} maxWidth={142} /> : <span className="label !text-[9.5px] !text-[var(--muted)]">No songs yet</span>}
      </div>}
      <div className="min-w-0 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="label">{TYPE_LABEL[p.type]}</span>
          {p.artist && !grouped && <><span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label">{p.artist}</span></>}
          <span aria-hidden className="label !text-[var(--faint)]">·</span><span className="label">{p.songs.length} {p.songs.length === 1 ? 'song' : 'songs'}</span>
        </div>
        <div data-tip-overflow className="text-[22px] font-semibold tracking-tight truncate">{p.title}</div>
      </div>
      <div className="w-full sm:w-64 flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <div className="flex gap-4 font-mono text-[11px] text-[var(--muted)] tabular-nums">
            <span data-tip="Done"><span className="text-[var(--ok-text)]">●</span> {t.done}</span>
            <span data-tip="In progress"><span className="text-[var(--warn-text)]">●</span> {t.progress}</span>
            <span data-tip="Mix ready">RDY {ready}/{p.songs.length}</span>
          </div>
          <span className="font-mono text-[28px] leading-none tabular-nums">{Math.round(t.percent * 100)}<span className="text-base text-[var(--muted)]">%</span></span>
        </div>
        <Meter t={t} segments={24} height={10} />
      </div>
    </button>
  )
}

export function Dashboard() {
  const projects = useStore((s) => s.projects)
  const view = useStore((s) => s.settings.dashboardView ?? 'rows')
  const w = useStore((s) => s.settings.inProgressWeight)
  const [creating, setCreating] = useState(false)
  const all = projects.flatMap((p) => p.songs.flatMap((s) => songStates(p, s)))
  const t = tally(all, w)
  const sort = useStore((s) => s.settings.dashboardSort ?? 'artist')
  const groups = arrange(projects, sort, w)
  // sections only once there's more than one artist
  const grouped = groups.length > 1
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
      {/* app bar: who this is + app-level utilities, kept quiet and out of the content's way */}
      <div className="flex items-center justify-between h-9">
        {/* the suite's mark; the tool's name is the page headline */}
        <Wordmark className="h-[34px] text-[var(--muted)]" />
        <div className="flex items-center gap-2">
          <SyncStatus />
          <ThemeToggle />
          <DataMenu />
        </div>
      </div>

      <main id="main" tabIndex={-1} className="outline-none">
      {/* hero: the headline and the one number that sums it up */}
      <header className="enter mt-12 sm:mt-16 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="min-w-0">
          <h1 className="text-[clamp(2rem,1.2rem+3vw,2.75rem)] leading-[1.05] font-semibold tracking-tight">Punch List</h1>
          <p className="mt-3 font-mono text-[12px] text-[var(--muted)] tabular-nums">
            {projects.length} {projects.length === 1 ? 'project' : 'projects'} · {projects.reduce((n, p) => n + p.songs.length, 0)} songs · {t.done} parts done · {t.applicable - t.done - t.progress} to go
          </p>
        </div>
        {projects.length > 0 && (
          <div className="w-full md:w-72 shrink-0">
            <div className="flex items-baseline justify-between mb-2.5">
              <span className="label">Overall</span>
              <span className="font-mono text-[40px] leading-none font-medium tabular-nums">{Math.round(t.percent * 100)}<span className="text-lg text-[var(--muted)]">%</span></span>
            </div>
            <Meter t={t} segments={32} height={12} />
          </div>
        )}
      </header>

      {/* list toolbar: the top of the list, set apart from the hero by space alone.
          Both view switches share one control, split by a hairline */}
      <div className="mt-14 sm:mt-16 mb-6 flex items-center justify-between gap-2">
        {projects.length > 0 ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* how the list looks */}
            <div className="flex items-center h-8 rounded-md bg-[var(--bg)] border border-[var(--line)] p-0.5">
              <PreviewToggle />
              <span className="mx-1 h-4 w-px bg-[var(--line-2)]" aria-hidden />
              <ViewToggle />
            </div>
            {/* what order it's in */}
            <SortMenu />
          </div>
        ) : <span />}
        <button onClick={() => setCreating(true)}
          className="hit h-8 pl-3 pr-4 shrink-0 whitespace-nowrap rounded-md flex items-center gap-2 text-[13px] font-medium bg-[var(--text)] text-[var(--bg)] hover:opacity-90 shadow-[var(--shadow-bevel)]">
          <Plus size={15} strokeWidth={2} />New project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="text-center text-[var(--muted)] py-24 border border-dashed border-[var(--line)] rounded-xl">No projects yet. Start one.</div>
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
          <a href="https://jessespencer.dev" target="_blank" rel="noopener noreferrer"
            className="text-[var(--muted)] hover:text-[var(--text)] underline decoration-[var(--line-2)] underline-offset-4">jessespencer.dev</a>
        </span>
      </footer>
      {creating && <NewProjectDialog onClose={() => setCreating(false)} />}
    </div>
  )
}
