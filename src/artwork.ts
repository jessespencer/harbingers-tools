/**
 * Project artwork: shrink the picked image in the browser, then upload it to
 * the sync server, which stores it in the same SQLite file as everything else.
 * Returns the URL to save on the project.
 */
const MAX_SIDE = 800

export async function uploadArtwork(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(file.type)) throw new Error('Pick a JPEG, PNG or WebP image.')
  const blob = await shrink(file)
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
