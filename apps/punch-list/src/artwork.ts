/**
 * Project artwork: shrink the picked image in the browser, then upload it to
 * the sync server, which stores it in the same SQLite file as everything else.
 * Returns the URL to save on the project.
 */
import { SYNC_ON } from './sync'

const MAX_SIDE = 800

export async function uploadArtwork(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(file.type)) throw new Error('Pick a JPEG, PNG or WebP image.')
  const blob = await shrink(file)
  // browser-only build: keep the shrunk image inline, in localStorage with the rest
  if (!SYNC_ON) return dataUrl(blob)
  let res: Response
  try {
    res = await fetch('/api/images', { method: 'POST', headers: { 'content-type': blob.type }, body: blob })
  } catch {
    throw new Error("Couldn't reach the server. Artwork needs the sync server; try again when you're back online.")
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? `Upload failed (${res.status})`)
  return body.url as string
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error("That image couldn't be read."))
    r.readAsDataURL(blob)
  })
}

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("That image couldn't be read.") })
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  const encode = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86))
  // WebP where the browser can make it (Safari can't), JPEG otherwise
  const webp = await encode('image/webp')
  if (webp?.type === 'image/webp') return webp
  const jpeg = await encode('image/jpeg')
  if (!jpeg) throw new Error("That image couldn't be converted.")
  return jpeg
}

/** Links the server can find a cover for (mirrors server/covers.mjs). */
export function isReleaseLink(link: string): boolean {
  if (!SYNC_ON) return false // needs the server to fetch the cover
  try {
    const u = new URL(releaseHref(link))
    return /^(open\.spotify\.com|([a-z0-9-]+\.)?bandcamp\.com|music\.apple\.com)$/.test(u.hostname) && u.pathname.length > 1
  } catch {
    return false
  }
}

/** Have the server fetch a release's cover from its Spotify / Bandcamp / Apple Music link. Returns the artwork URL. */
export async function coverFromLink(link: string): Promise<string> {
  let res: Response
  try {
    res = await fetch('/api/covers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: releaseHref(link) }) })
  } catch {
    throw new Error("Couldn't reach the server to fetch the cover.")
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? `Couldn't get the cover (${res.status}).`)
  return body.url as string
}

/** A pasted link as https (the server only reads https). */
const releaseHref = (link: string) => `https://${link.trim().replace(/^https?:\/\//i, '')}`
