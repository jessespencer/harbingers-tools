import { ArrowUpRight, Check, ChevronLeft, Ellipsis, Plus, Presentation, SlidersVertical } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { navigate } from '../../App'
import { phaseStats } from '../../phoneBoard'
import { pct, projectTally } from '../../progress'
import { useStore } from '../../store'
import type { Project } from '../../types'
import { IconButton } from '../IconButton'
import { LocalChip } from '../LocalNotice'
import { Menu, MenuDivider, MenuGroup, MenuItem, MenuRadio } from '../Menu'
import { Meter } from '../ProgressBar'
import { SyncStatus } from '../SyncStatus'
import { THEME_OPTIONS } from '../ThemeToggle'
import { confirmDelete } from '../Toasts'

/**
 * The board's header on a phone: back, the record's kicker, an overflow menu for the
 * toolbar (style, theme, settings, delete); then the title, overall %, a meter and one
 * line of phase stats. Title and artist are edited in Project settings here.
 */
export function PhoneHeader({ project, done, celebrate, onOpenSettings }: {
  project: Project
  done: boolean
  celebrate: boolean
  onOpenSettings: (focus: true | 'release') => void
}) {
  const boardStyle = useStore((s) => s.settings.boardStyle)
  const theme = useStore((s) => s.settings.theme ?? 'system')
  const w = useStore((s) => s.settings.inProgressWeight)
  const { updateSettings, deleteProject } = useStore(useShallow((s) => ({ updateSettings: s.updateSettings, deleteProject: s.deleteProject })))
  const total = projectTally(project, w)
  const stats = phaseStats(project, w)
  const n = project.songs.length
  const kind = project.type === 'ep' ? 'EP' : project.type

  return (
    <header className="px-3 pt-2 pb-4 border-b border-[var(--line)] bg-[var(--inset)]">
      <div className="flex items-center gap-1">
        <IconButton variant="ghost" label="All projects" onClick={() => navigate('/')} className="!size-11 -ml-1">
          <ChevronLeft size={20} strokeWidth={1.75} />
        </IconButton>
        <div className="flex-1 min-w-0 flex items-center gap-2">
          {project.accent && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: project.accent, boxShadow: `0 0 8px ${project.accent}` }} />}
          <span className="label truncate" data-tip-overflow>{kind}{project.artist && <><span aria-hidden className="!text-[var(--faint)]"> · </span>{project.artist}</>}</span>
        </div>
        <SyncStatus />
        <LocalChip />
        <Menu label="More" icon={<Ellipsis size={18} strokeWidth={1.75} />} width="w-56" triggerClassName="!size-11 !border-transparent !bg-transparent -mr-1">
          {(close) => <>
            <MenuGroup label="Board style">
              {(['clean', 'whiteboard'] as const).map((st) => (
                <MenuRadio key={st} className="min-h-11" checked={boardStyle === st} onClick={() => { close(); updateSettings({ boardStyle: st }) }}>
                  {st === 'clean' ? <SlidersVertical size={14} strokeWidth={1.75} aria-hidden /> : <Presentation size={14} strokeWidth={1.75} aria-hidden />}
                  {st === 'clean' ? 'Console' : 'Whiteboard'}
                </MenuRadio>
              ))}
            </MenuGroup>
            <MenuGroup label="Theme">
              {THEME_OPTIONS.map(({ v, name, Icon }) => (
                <MenuRadio key={v} className="min-h-11" checked={theme === v} onClick={() => { close(); updateSettings({ theme: v }) }}>
                  <Icon size={14} strokeWidth={1.75} aria-hidden />{name}
                </MenuRadio>
              ))}
            </MenuGroup>
            <MenuDivider />
            <MenuItem className="min-h-11" onClick={() => { close(); onOpenSettings(true) }}>Project settings…</MenuItem>
            <MenuItem danger className="min-h-11" onClick={async () => {
              close()
              const ok = await confirmDelete({
                projectId: project.id, title: `Delete “${project.title}”?`, done: `Deleted “${project.title}”`,
                body: `Its ${n} ${n === 1 ? 'song' : 'songs'} and all their progress and notes go with it.`,
              }, () => deleteProject(project.id))
              if (ok) navigate('/')
            }}>Delete project…</MenuItem>
          </>}
        </Menu>
      </div>

      <div className="px-1 pt-2">
        <div className="flex items-start gap-3">
          <h1 className="flex-1 min-w-0 text-[26px] leading-[1.15] font-semibold tracking-tight break-words">{project.title || 'Untitled project'}</h1>
          {!done && (
            <span className="font-mono text-[30px] leading-none font-medium tabular-nums pt-0.5" aria-label={`Overall ${pct(total.percent)}`}>
              {Math.round(total.percent * 100)}<span className="text-[var(--muted)] text-base">%</span>
            </span>
          )}
        </div>

        {done ? (
          <div className={`done-banner ${celebrate ? 'done-banner-pop' : ''} mt-4 rounded-lg border pl-4 pr-3 py-3 flex items-center gap-4`}>
            <div className="flex flex-col gap-1">
              <span className="label !text-[var(--text)]/75">{n} {n === 1 ? 'song' : 'songs'} mastered</span>
              <span className="flex items-center gap-1.5 text-[24px] font-semibold tracking-tight leading-none text-[var(--ok-text)]">
                <Check size={20} strokeWidth={3} aria-hidden />Done
              </span>
            </div>
            {project.releaseUrl ? (
              <a href={project.releaseUrl} target="_blank" rel="noreferrer"
                className="ml-auto h-11 pl-4 pr-3.5 rounded-md flex items-center gap-1.5 text-[14px] font-medium bg-[var(--text)] text-[var(--bg)] hover:opacity-90 shadow-[var(--shadow-bevel)]">
                Listen<ArrowUpRight size={15} strokeWidth={2} aria-hidden />
              </a>
            ) : (
              <button onClick={() => onOpenSettings('release')}
                className="ml-auto h-11 px-3 rounded-md flex items-center gap-1.5 text-[13px] border border-[var(--line-2)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--muted)]">
                <Plus size={14} strokeWidth={2} aria-hidden />Add release link
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-3"><Meter t={total} segments={32} height={6} /></div>
            <p className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 font-mono text-[10.5px] uppercase tracking-[.06em] text-[var(--muted)]">
              {stats.map((s) => (
                <span key={s.kind} className="whitespace-nowrap">{s.label} <span className="text-[var(--text)] tabular-nums">{s.value}</span></span>
              ))}
            </p>
          </>
        )}
      </div>
    </header>
  )
}
