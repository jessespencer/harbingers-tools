import { useState } from 'react'
import type { Project } from '../types'

/**
 * A project's artwork, square. Without artwork (or if it fails to load) it
 * shows a placeholder in the project's color (grey if it has none) with its first letter.
 */
export function Cover({ project, size, className = '' }: { project: Project; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null)
  const src = project.artwork && broken !== project.artwork ? project.artwork : null
  const style = size ? { width: size, height: size } : undefined
  const base = `shrink-0 aspect-square rounded-md overflow-hidden border border-[var(--line)] ${className}`
  const c = project.accent || 'var(--muted)'
  if (src) return <img src={src} alt="" draggable={false} onError={() => setBroken(src)} style={style} className={`${base} object-cover bg-[var(--inset)]`} />
  return (
    <div style={{ ...style, background: `radial-gradient(120% 120% at 20% 10%, color-mix(in srgb, ${c} ${project.accent ? 38 : 18}%, var(--inset)), var(--inset))` }}
      className={`${base} grid place-items-center shadow-[var(--shadow-inset)]`}>
      <span className="font-semibold leading-none select-none" style={{ color: c, fontSize: size ? Math.round(size * 0.42) : '3.5rem', textShadow: project.accent ? `0 0 18px color-mix(in srgb, ${project.accent} 60%, transparent)` : undefined }}>
        {project.title.trim().charAt(0).toUpperCase() || '·'}
      </span>
    </div>
  )
}
