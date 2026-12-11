// Find a record's cover art from its release link (Spotify, Bandcamp, Apple Music).
//
// The server does this, not the browser: these sites don't allow cross-origin
// reads, and the server already stores artwork. Only known music sites (and
// their image hosts) are ever fetched, every redirect is checked against the
// same lists, and responses are size- and time-limited, so a pasted link can't
// point the server at anything else.

/** Pages we'll read a release from. */
const PAGE_HOSTS = [/^open\.spotify\.com$/, /^([a-z0-9-]+\.)?bandcamp\.com$/, /^music\.apple\.com$/]
/** Where those sites keep their cover images. */
const IMAGE_HOSTS = [/^i\.scdn\.co$/, /^([a-z0-9-]+\.)*spotifycdn\.com$/, /^([a-z0-9-]+\.)?bcbits\.com$/, /^([a-z0-9-]+\.)?mzstatic\.com$/]

const TIMEOUT_MS = 8000
const MAX_PAGE = 2 * 1024 * 1024
const MAX_IMAGE = 5 * 1024 * 1024
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const NOT_FOUND = 'Couldn’t find a release at that link'

export class CoverError extends Error {
  constructor(message, status = 422) { super(message); this.status = status }
}

const allowed = (u, hosts) => u.protocol === 'https:' && !u.port && !u.username && hosts.some((h) => h.test(u.hostname))

/** True if this is a link we know how to find a cover for. */
export function isReleaseLink(link) {
  try { return allowed(new URL(link), PAGE_HOSTS) } catch { return false }
}

/** fetch, following at most 3 redirects, each of which must stay on an allowed host. */
async function safeFetch(fetchImpl, url, hosts, accept, notFound) {
  let u = new URL(url)
  for (let hop = 0; hop < 4; hop++) {
    if (!allowed(u, hosts)) throw new CoverError(`Not a link we can read: ${u.hostname}`)
    const r = await fetchImpl(u.href, { redirect: 'manual', headers: { accept, 'user-agent': 'PunchList/1.0 (cover art lookup)' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue }
    if (!r.ok) throw new CoverError(notFound, 502)
    return r
  }
  throw new CoverError('Too many redirects', 502)
}

/** Read a response body, refusing anything larger than `limit`, counted as it streams in (the header can lie or be missing). */
async function readLimited(r, limit) {
  if (Number(r.headers.get('content-length')) > limit) {
    await r.body?.cancel().catch(() => {})
    throw new CoverError('Too large', 502)
  }
  if (!r.body) return Buffer.alloc(0)
  const reader = r.body.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) { await reader.cancel().catch(() => {}); throw new CoverError('Too large', 502) }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

/** The cover image URL for a release link. */
export async function coverUrlFor(link, fetchImpl = fetch) {
  if (!isReleaseLink(link)) throw new CoverError('Paste a Spotify, Bandcamp or Apple Music link', 400)
  const u = new URL(link)
  if (u.hostname === 'open.spotify.com') {
    // Spotify's oEmbed: public, no key, returns the cover as thumbnail_url
    const api = `https://open.spotify.com/oembed?url=${encodeURIComponent(u.origin + u.pathname)}`
    const r = await safeFetch(fetchImpl, api, PAGE_HOSTS, 'application/json', NOT_FOUND)
    const json = JSON.parse((await readLimited(r, MAX_PAGE)).toString('utf8'))
    if (typeof json?.thumbnail_url !== 'string') throw new CoverError('Spotify didn’t return a cover', 502)
    // oEmbed hands back the 300px size; the same image id with this prefix is 640px
    return json.thumbnail_url.replace('ab67616d00001e02', 'ab67616d0000b273')
  }
  // Bandcamp and Apple Music name their cover in the page's og:image tag
  const r = await safeFetch(fetchImpl, u.href, PAGE_HOSTS, 'text/html', NOT_FOUND)
  const html = (await readLimited(r, MAX_PAGE)).toString('utf8')
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0]?.match(/content=["']([^"']+)["']/i)
  if (!m) throw new CoverError('No cover found on that page', 502)
  const src = m[1].replace(/&amp;/g, '&')
  // Apple's share image is a 1200×630 letterbox; its CDN serves the square cover at any size
  return /mzstatic\.com\//.test(src) ? src.replace(/\/\d+x\d+[a-z]*(-\d+)?\.(jpg|png|webp)$/, '/800x800bb.jpg') : src
}

/** Find and download a release's cover: `{ mime, bytes }`. */
export async function fetchCover(link, fetchImpl = fetch) {
  const src = await coverUrlFor(link, fetchImpl)
  const r = await safeFetch(fetchImpl, src, IMAGE_HOSTS, 'image/*', 'The cover couldn’t be downloaded')
  const mime = (r.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  if (!IMAGE_TYPES.has(mime)) throw new CoverError('The cover isn’t a JPEG, PNG or WebP', 502)
  const bytes = await readLimited(r, MAX_IMAGE)
  if (!bytes.length) throw new CoverError('The cover was empty', 502)
  return { mime, bytes }
}
