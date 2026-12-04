import { useState } from 'react'
import { useStore } from '../store'
import { projectTally, partsComplete, songStates, tally } from '../progress'
import { Meter } from './ProgressBar'
import { LedMatrix } from './LedMatrix'
import { NewProjectDialog } from './NewProjectDialog'
import { navigate } from '../App'
import type { Project } from '../types'
import { ThemeToggle } from './ThemeToggle'
import { DataMenu } from './DataMenu'
import { SyncStatus } from './SyncStatus'
import { Cover } from './Cover'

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
      <span className="font-mono text-[15px] text-[var(--muted)] tabular-nums">{Math.round(t.percent * 100)}%</span>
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
      className="group panel rounded-xl text-left w-full flex flex-col gap-4 p-5 pt-6 hover:border-[var(--line-2)] transition-colors relative overflow-hidden">
      <span className="absolute top-0 inset-x-0 h-[3px]" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} />
      <div className="min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="label">{TYPE_LABEL[p.type]}</span>
          <span className="label !text-[var(--faint)]">·</span><span className="label">{p.songs.length} songs</span>
        </div>
        <div className="text-[19px] font-semibold tracking-tight leading-snug truncate" title={p.title}>{p.title}</div>
        {p.artist && !grouped && <div className="text-[13px] text-[var(--muted)] truncate">{p.artist}</div>}
      </div>
      {preview === 'artwork' ? <Cover project={p} className="w-full" /> : (
        <div className="rounded-md bg-[var(--inset)] border border-[var(--line)] p-3 shadow-[var(--shadow-inset)] grid place-items-center min-h-[92px]">
          {p.songs.length ? <LedMatrix project={p} dot={7} gap={3} maxWidth={240} /> : <span className="label !text-[var(--faint)]">No songs yet</span>}
        </div>
      )}
      <div className="mt-auto flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <div className="flex gap-3 font-mono text-[11px] text-[var(--muted)] tabular-nums">
            <span title="Done"><span className="text-[var(--led-green)]">●</span> {t.done}</span>
            <span title="In progress"><span className="text-[var(--led-amber)]">●</span> {t.progress}</span>
            <span title="Mix ready">RDY {ready}/{p.songs.length}</span>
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
    <div role="radiogroup" aria-label={label} className="flex h-8 rounded-md bg-[var(--bg)] border border-[var(--line)] p-0.5">
      {options.map((o) => (
        <button key={o.v} role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={`label !text-[10px] px-3 rounded-[5px] flex items-center gap-2 ${value === o.v ? '!text-[var(--text)] bg-[var(--panel-2)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'hover:!text-[var(--text)]'}`}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  )
}

function ViewToggle() {
  const view = useStore((s) => s.settings.dashboardView ?? 'rows')
  const updateSettings = useStore((s) => s.updateSettings)
  return <Segmented label="Layout" value={view} onChange={(v) => updateSettings({ dashboardView: v })} options={[
    { v: 'rows', label: 'Rows', icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="2" width="14" height="3" rx="1" /><rect x="1" y="6.5" width="14" height="3" rx="1" /><rect x="1" y="11" width="14" height="3" rx="1" /></svg> },
    { v: 'tiles', label: 'Tiles', icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="1" width="6" height="6" rx="1" /><rect x="9" y="1" width="6" height="6" rx="1" /><rect x="1" y="9" width="6" height="6" rx="1" /><rect x="9" y="9" width="6" height="6" rx="1" /></svg> },
  ]} />
}

function PreviewToggle() {
  const preview = usePreview()
  const updateSettings = useStore((s) => s.updateSettings)
  return <Segmented label="Preview" value={preview} onChange={(v) => updateSettings({ dashboardPreview: v })} options={[
    { v: 'status', label: 'Status', icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">{[2, 6.5, 11].flatMap((y) => [2, 6.5, 11].map((x) => <circle key={`${x}${y}`} cx={x + 1.5} cy={y + 1.5} r="1.6" />))}</svg> },
    { v: 'artwork', label: 'Artwork', icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1.75" y="1.75" width="12.5" height="12.5" rx="1.5" /><circle cx="8" cy="8" r="3" /><circle cx="8" cy="8" r=".6" fill="currentColor" /></svg> },
  ]} />
}

function ProjectRow({ p, grouped }: { p: Project; grouped: boolean }) {
  const w = useStore((s) => s.settings.inProgressWeight)
  const preview = usePreview()
  const t = projectTally(p, w)
  const ready = p.songs.filter((s) => partsComplete(p, s)).length
  return (
    <button onClick={() => navigate(`/p/${p.id}`)}
      className={`group panel rounded-xl text-left w-full grid grid-cols-[auto_1fr_auto] items-center gap-8 px-6 ${preview === 'artwork' ? 'py-4' : 'py-5'} hover:border-[var(--line-2)] transition-colors relative overflow-hidden`}>
      <span className="absolute left-0 inset-y-0 w-[3px]" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} />
      {/* fixed width, so every title starts at the same place whatever the column count */}
      {preview === 'artwork' ? <Cover project={p} size={72} /> : <div className="w-[168px] min-h-[46px] rounded-md bg-[var(--inset)] border border-[var(--line)] p-3 shadow-[var(--shadow-inset)] grid place-items-center">
        {p.songs.length ? <LedMatrix project={p} dot={7} gap={3} maxWidth={142} /> : <span className="label !text-[9.5px] !text-[var(--faint)]">No songs yet</span>}
      </div>}
      <div className="min-w-0 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="label">{TYPE_LABEL[p.type]}</span>
          {p.artist && !grouped && <><span className="label !text-[var(--faint)]">·</span><span className="label">{p.artist}</span></>}
          <span className="label !text-[var(--faint)]">·</span><span className="label">{p.songs.length} songs</span>
        </div>
        <div className="text-[22px] font-semibold tracking-tight group-hover:text-[var(--text)]">{p.title}</div>
      </div>
      <div className="w-64 flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <div className="flex gap-4 font-mono text-[11px] text-[var(--muted)] tabular-nums">
            <span title="Done"><span className="text-[var(--led-green)]">●</span> {t.done}</span>
            <span title="In progress"><span className="text-[var(--led-amber)]">●</span> {t.progress}</span>
            <span title="Mix ready">RDY {ready}/{p.songs.length}</span>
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
  const groups = groupByArtist(projects)
  // sections only once there's more than one artist
  const grouped = groups.length > 1
  return (
    <div className="max-w-5xl mx-auto px-8 py-12">
      <header className="flex items-end justify-between mb-10">
        <div>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="led led-done !size-2.5" />
            <span className="label">Punch List</span>
          </div>
          <h1 className="text-[40px] leading-none font-semibold tracking-tight">Recording in progress</h1>
          <p className="mt-3 font-mono text-[12px] text-[var(--muted)] tabular-nums">
            {projects.reduce((n, p) => n + p.songs.length, 0)} songs · {t.done} parts done · {t.applicable - t.done - t.progress} to go
          </p>
        </div>
        <div className="flex items-center gap-2">
        <SyncStatus />
        <ThemeToggle />
        <button onClick={() => setCreating(true)}
          className="label !text-[var(--text)] rounded-md border border-[var(--line-2)] bg-[var(--panel-2)] h-8 px-4 flex items-center hover:border-[var(--muted)] shadow-[var(--shadow-bevel)]">
          + New project
        </button>
        <DataMenu />
        </div>
      </header>
      {projects.length === 0 ? (
        <div className="text-center text-[var(--muted)] py-24 border border-dashed border-[var(--line)] rounded-xl">No projects yet. Start one.</div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <PreviewToggle />
            <ViewToggle />
          </div>
          <div className="flex flex-col gap-12">
            {groups.map((g) => (
              <section key={g.key} aria-label={grouped ? g.name : undefined}>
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
      <footer className="mt-16 pt-6 border-t border-[var(--line)] flex justify-center">
        <span className="label !normal-case !tracking-normal !text-[12px] !text-[var(--faint)]">
          Built by{' '}
          <a href="https://jessespencer.dev" target="_blank" rel="noopener noreferrer"
            className="text-[var(--muted)] hover:text-[var(--text)] underline decoration-[var(--line-2)] underline-offset-4">jessespencer.dev</a>
        </span>
      </footer>
      {creating && <NewProjectDialog onClose={() => setCreating(false)} />}
    </div>
  )
}
