import { ArrowUpRight, Check, Ellipsis, Plus, Presentation, SlidersVertical } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { navigate } from '../../App'
import { phaseSummary, pct, projectStatus, projectTally } from '../../progress'
import { useStore } from '../../store'
import type { Project } from '../../types'
import { Cover } from '../Cover'
import { LocalChip } from '../LocalNotice'
import { Menu, MenuDivider, MenuItem } from '../Menu'
import { Meter } from '../ProgressBar'
import { SyncStatus } from '../SyncStatus'
import { ThemeToggle } from '../ThemeToggle'
import { confirmDelete } from '../Toasts'
import { Stat } from './Stat'

/** The board's top bar: back link, toolbar, artwork, title and the progress stats (or the done banner). */
export function BoardHeader({ project, done, celebrate, onOpenSettings }: {
  project: Project
  /** Every song is mastered. */
  done: boolean
  /** The done banner's one-off pop, right as the record finishes. */
  celebrate: boolean
  onOpenSettings: (focus: true | 'release') => void
}) {
  const boardStyle = useStore((s) => s.settings.boardStyle)
  const w = useStore((s) => s.settings.inProgressWeight)
  const { updateSettings, updateProject, deleteProject } = useStore(useShallow((s) => ({ updateSettings: s.updateSettings, updateProject: s.updateProject, deleteProject: s.deleteProject })))
  const total = projectTally(project, w)
  const status = projectStatus(project)
  const summary = phaseSummary(project, w)

  return (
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
                data-tip={st === 'clean' ? 'Console' : 'Whiteboard'} data-tip-key="W" aria-label={st === 'clean' ? 'Console style' : 'Whiteboard style'} aria-pressed={boardStyle === st}
                className={`hit w-8 grid place-items-center rounded-[5px] ${boardStyle === st ? 'text-[var(--text)] bg-[var(--panel-2)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>
                {st === 'clean' ? <SlidersVertical size={15} strokeWidth={1.75} /> : <Presentation size={15} strokeWidth={1.75} />}
              </button>
            ))}
          </div>
          <ThemeToggle />
          <Menu label="More" icon={<Ellipsis size={16} strokeWidth={1.75} />} width="w-48">
            {(close) => <>
              <MenuItem onClick={() => { close(); onOpenSettings(true) }}>Project settings…</MenuItem>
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
        <button onClick={() => onOpenSettings(true)} data-tip={project.artwork ? 'Change artwork' : 'Add artwork'} aria-label={project.artwork ? 'Change artwork' : 'Add artwork'}
          className="shrink-0 rounded-md shadow-[var(--shadow-pop)] hover:brightness-110 transition-[filter]">
          <Cover project={project} className="size-16 md:size-[104px]" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            {project.accent && <span className="size-2 rounded-full" style={{ background: project.accent, boxShadow: `0 0 8px ${project.accent}` }} />}
            <button onClick={() => onOpenSettings(true)} data-tip="Change type (single / EP / album)"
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
              <button onClick={() => onOpenSettings('release')}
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
  )
}
