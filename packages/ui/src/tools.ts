/**
 * Every Harbingers web tool, in switcher order. In production they share one
 * server: Punch List at / (or VITE_PUNCH_LIST_BASE, /punch-list/ in the public
 * build), the others at /<id>/. Adding a tool: add it here,
 * give its Vite config `base: '/<id>/'` and its own dev port.
 */
export type Tool = {
  id: string
  name: string
  /** One line for the switcher. */
  blurb: string
  /** Where the tool lives on the tools server. */
  path: string
  /** Its Vite dev server port, so the switcher works in `npm run dev` too. */
  devPort: number
}

export const TOOLS: Tool[] = [
  { id: 'punch-list', name: 'Punch List', blurb: 'Track every song, part by part', path: import.meta.env.VITE_PUNCH_LIST_BASE || '/', devPort: 5173 },
  { id: 'patchbay', name: 'Patchbay', blurb: 'Label, normal and patch your rack', path: '/patchbay/', devPort: 5174 },
]

/** The URL of a tool from wherever we are now (dev servers each run on their own port). */
export function toolHref(tool: Tool): string {
  if (import.meta.env.DEV) {
    const { protocol, hostname } = window.location
    return `${protocol}//${hostname}:${tool.devPort}${tool.path}`
  }
  return tool.path
}
