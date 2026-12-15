import type { Project } from './types'
import seed from './seed.json'

// Real Harbingers projects (a snapshot of the Pi's data), shown on a brand-new
// device until it syncs, and loadable from the public build's empty dashboard.
// Artwork lives in public/seed/, so it's resolved against the app's base path.

export function seedProjects(): Project[] {
  const projects = structuredClone(seed.projects) as unknown as Project[]
  return projects.map((p) => (p.artwork ? { ...p, artwork: `${import.meta.env.BASE_URL}${p.artwork}` } : p))
}

const SEED_IDS = new Set(seed.projects.map((p) => p.id))

/** True when any of the example projects is on the dashboard. */
export const hasExamples = (projects: Project[]) => projects.some((p) => SEED_IDS.has(p.id))

/** The user's own projects, without the examples. */
export const withoutExamples = (projects: Project[]) => projects.filter((p) => !SEED_IDS.has(p.id))

/** The user's projects plus whichever examples are missing, examples first. */
export function withExamples(projects: Project[]): Project[] {
  const have = new Set(projects.map((p) => p.id))
  return [...seedProjects().filter((p) => !have.has(p.id)), ...projects]
}
