import type { Tally } from '../progress'

/** Segmented LED meter: green = done, amber = weighted in-progress. */
export function Meter({ t, segments = 12, height = 8, gap = 2 }: { t: Tally; segments?: number; height?: number; gap?: number }) {
  const doneSegs = Math.round(t.doneShare * segments)
  const progSegs = Math.min(segments - doneSegs, Math.round((t.doneShare + t.progressShare) * segments) - doneSegs)
  return (
    <div className="flex w-full" style={{ height, gap }}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={`seg ${i < doneSegs ? 'seg-done' : i < doneSegs + progSegs ? 'seg-progress' : ''}`} />
      ))}
    </div>
  )
}

// legacy name used by the song drawer
export const ProgressBar = ({ t }: { t: Tally; accent?: string; height?: number }) => <Meter t={t} segments={20} />
