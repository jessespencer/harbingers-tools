import type { Project } from './types'
import seed from './seed.json'

// Real Harbingers projects (a snapshot of the Pi's data), shown on a brand-new
// device until it syncs, and as the starting point of the public build.
// Artwork lives in public/seed/, so it's resolved against the app's base path.

export function seedProjects(): Project[] {
  const projects = structuredClone(seed.projects) as unknown as Project[]
  return projects.map((p) => (p.artwork ? { ...p, artwork: `${import.meta.env.BASE_URL}${p.artwork}` } : p))
}
