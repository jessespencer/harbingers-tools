import { stateOf } from '../progress'
import type { Project } from '../types'

const COLOR = {
  done: 'var(--led-green)',
  progress: 'var(--led-amber)',
  next: 'var(--led-off)',
  na: 'transparent',
}

/**
 * Tiny songs × columns dot grid: the whole board at a glance.
 * With `maxWidth`, dots shrink so a project with many columns still fits.
 */
export function LedMatrix({ project, dot: dotMax = 6, gap: gapMax = 3, maxWidth }: { project: Project; dot?: number; gap?: number; maxWidth?: number }) {
  const n = project.columns.length
  let dot = dotMax, gap = gapMax
  if (maxWidth && n * dot + (n - 1) * gap > maxWidth) {
    const scale = maxWidth / (n * dotMax + (n - 1) * gapMax)
    dot = Math.max(2, Math.floor(dotMax * scale))
    gap = Math.max(1, Math.floor(gapMax * scale))
  }
  return (
    <div className="inline-grid" style={{ gridTemplateColumns: `repeat(${project.columns.length}, ${dot}px)`, gap }}>
      {project.songs.flatMap((s) =>
        project.columns.map((c) => {
          const st = stateOf(project, s.id, c.id)
          return (
            <span key={s.id + c.id} className="rounded-full"
              style={{
                width: dot, height: dot, background: COLOR[st],
                boxShadow: st === 'done' ? '0 0 4px color-mix(in srgb, var(--led-green) 50%, transparent)' : st === 'progress' ? '0 0 4px color-mix(in srgb, var(--led-amber) 40%, transparent)' : st === 'na' ? 'inset 0 0 0 1px var(--line)' : 'var(--led-off-shadow)',
              }} />
          )
        }),
      )}
    </div>
  )
}
